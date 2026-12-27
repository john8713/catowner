// three / rapier 를 배포용 단일 파일로 묶음 (게임 코드는 묶지 않음)
import { build } from 'esbuild';
await build({ stdin:{ contents:`export * from 'three'; export {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'; export {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'; export {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';`, resolveDir:'.' }, bundle:true, minify:true, format:'esm', outfile:'public/vendor/three.js', legalComments:'inline' });
await build({ stdin:{ contents:`export { default } from '@dimforge/rapier3d-compat';`, resolveDir:'.' }, bundle:true, minify:true, format:'esm', outfile:'public/vendor/rapier.js' });
