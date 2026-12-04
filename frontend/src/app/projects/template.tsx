// The root template only remounts when the first path segment changes, so
// /projects ↔ /projects/kafka needs its own for the wipe to replay.
export { default } from '../template'
