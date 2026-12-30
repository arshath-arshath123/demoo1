# Gondola Pyrometer

A single-screen HTML5 canvas arcade game set on an animated alpine tramway above a heated canyon. No build step or dependencies are required.

## Run

Open `index.html` in a modern browser.

## Controls

- Move with the arrow keys or **W**/**A**/**S**/**D**. You can also steer horizontally with the mouse or touch.
- Each kiln displays its target filament color. Select the matching red, blue, yellow, or green filament with **1–4** or by clicking its sheave pyrometer.
- Move near a sheave and press **E** to regulate its kiln zone. Each zone has its own temperature, safe setpoint, heating rate, and cooling rate; a correct match drives its temperature toward that setpoint. Clicking a pyrometer can also calibrate it.
- Level 1 is a guided, calm starter stage with stable conveyors and crosswind disabled. Its platforms provide clear routes to both pyrometers.
- The HUD counts successful activations. Levels configured for conveyor reversal flip both adjacent belts every third success; belt cargo and nearby gondola drift follow the new direction.
- Press **Enter** or click to start or restart.
- Press **P** or **Escape** to pause or resume.

Collect the glowing frost and regulate both kiln zones before a fragile core reaches its melting threshold.
Each core displays its temperature tolerance and melt threshold. A kiln crossing its safe limit triggers a flashing warning; reaching the core's melt threshold ends the run.