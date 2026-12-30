[AllWeatherJS](https://github.com/maxliebscher/AllWeatherJS/tree/eb04c91ada805248ee08fdd4af4ead5b0bbccd3b) 0.3.0, MIT. See LICENSE.

The optional Dynamic sky effect uses the headless simulation. The tracker supplies its own shader, particle renderer and animation clock.

To reproduce weather.js from the pinned upstream checkout with esbuild 0.28.2, run

```sh
echo "export {createWeather, nextWeather} from './src/weather.js'" > shelf-entry.js
esbuild shelf-entry.js --bundle --format=esm --minify --banner:js='/*! AllWeatherJS v0.3.0 | Copyright 2026 Max Liebscher and AllWeatherJS contributors | MIT, see LICENSE */' --outfile=weather.js
```
