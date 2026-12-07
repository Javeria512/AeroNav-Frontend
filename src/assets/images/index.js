/**
 * images/index.js
 * ---------------------------------------------------------------
 * All images used in the app, loaded with require().
 * Import them like this:
 *   import images from '../assets/images';
 *   <Image source={images.satellite} />
 *
 * The pictures were taken from the AERONAV design file.
 */
const images = {
  satellite: require('./satellite_map.jpg'), // big offline satellite map
  droneFrame: require('./drone_frame.jpg'), // one frame from the drone video
  mapF7: require('./map_f7.jpg'),
  mapG9: require('./map_g9.jpg'),
  mapE11: require('./map_e11.jpg'),
  mapSaddar: require('./map_saddar.jpg'),
  mapF6: require('./map_f6.jpg'),
  mapI8: require('./map_i8.jpg'),
};

export default images;
