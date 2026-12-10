package com.aeronav

/*
 * FileUploadModule.kt
 * ---------------------------------------------------------------
 * Sends a file the user picked (a content:// uri from the file chooser)
 * to the Lab PC as the raw request body, with progress and cancel.
 * JavaScript uses it from src/api/client.js → uploadFile().
 *
 * Why not React Native's own XMLHttpRequest?
 *   On Android its upload code writes the body one byte at a time, asks
 *   the file for its size again on every byte, and counts every byte
 *   twice. A 10 MB video took about 5 minutes on the emulator and the
 *   bar showed 100 % when only half was sent. This module reads the
 *   file in 64 KB pieces with OkHttp (already part of React Native), so
 *   the upload runs at network speed and the progress is right.
 *
 * What JavaScript sees:
 *   NativeModules.FileUpload.upload(id, url, uri, size)
 *       → Promise { status, body }   (status = HTTP code, body = text)
 *   NativeModules.FileUpload.cancel(id)
 *   event "FileUploadProgress" { id, sent, total } about 5 times a second
 */

import android.net.Uri
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import okhttp3.Call
import okhttp3.Callback
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.Response
import okio.BufferedSink

class FileUploadModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  // Big videos can take minutes: no time limit while sending
  private val client =
      OkHttpClient.Builder()
          .connectTimeout(15, TimeUnit.SECONDS)
          .writeTimeout(0, TimeUnit.SECONDS)
          .readTimeout(0, TimeUnit.SECONDS)
          .build()

  // Uploads that are running now, by id (so cancel(id) can stop one)
  private val runningCalls = ConcurrentHashMap<Int, Call>()

  override fun getName(): String = "FileUpload"

  /**
   * upload(id, url, uri, size)
   * Starts sending the file. `size` is the file size from the picker
   * (0 when unknown). The promise resolves when the Lab PC answers,
   * also for an error answer (JavaScript reads the status), and is
   * rejected when the PC cannot be reached or the upload is cancelled.
   */
  @ReactMethod
  fun upload(id: Int, url: String, uri: String, size: Double, promise: Promise) {
    val totalBytes = size.toLong()

    // The request body: copies the file into the connection piece by piece
    val body =
        object : RequestBody() {
          override fun contentType() = "application/octet-stream".toMediaType()

          // -1 = unknown length (then OkHttp sends the body in chunks)
          override fun contentLength() = if (totalBytes > 0) totalBytes else -1L

          override fun writeTo(sink: BufferedSink) {
            val input =
                reactApplicationContext.contentResolver.openInputStream(Uri.parse(uri))
                    ?: throw IOException("The file could not be opened.")
            input.use {
              val buffer = ByteArray(64 * 1024)
              var sent = 0L
              var lastEvent = 0L
              while (true) {
                val count = input.read(buffer)
                if (count == -1) {
                  break // end of the file
                }
                sink.write(buffer, 0, count)
                sent += count
                // Tell JavaScript at most 5 times a second
                val now = System.currentTimeMillis()
                if (now - lastEvent > 200) {
                  sendProgress(id, sent, totalBytes)
                  lastEvent = now
                }
              }
              sendProgress(id, sent, totalBytes)
            }
          }
        }

    val call = client.newCall(Request.Builder().url(url).post(body).build())
    runningCalls[id] = call

    // enqueue = run on OkHttp's own thread, then call us back
    call.enqueue(
        object : Callback {
          override fun onFailure(call: Call, e: IOException) {
            runningCalls.remove(id)
            val code = if (call.isCanceled()) "cancelled" else "network"
            promise.reject(code, e.message ?: "The upload stopped.", e)
          }

          override fun onResponse(call: Call, response: Response) {
            runningCalls.remove(id)
            response.use {
              val result = Arguments.createMap()
              result.putInt("status", response.code)
              result.putString("body", response.body?.string() ?: "")
              promise.resolve(result)
            }
          }
        })
  }

  /** cancel(id): stops a running upload (its promise is rejected with "cancelled"). */
  @ReactMethod
  fun cancel(id: Int) {
    runningCalls.remove(id)?.cancel()
  }

  // Needed by React Native's NativeEventEmitter; nothing to do here
  @ReactMethod fun addListener(eventName: String) {}

  @ReactMethod fun removeListeners(count: Double) {}

  /** Sends the "FileUploadProgress" event to JavaScript. */
  private fun sendProgress(id: Int, sent: Long, total: Long) {
    val event = Arguments.createMap()
    event.putInt("id", id)
    event.putDouble("sent", sent.toDouble())
    event.putDouble("total", total.toDouble())
    reactApplicationContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("FileUploadProgress", event)
  }
}
