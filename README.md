# Gondola Pyrometer

A single-screen HTML5 canvas arcade game set on an animated alpine tramway above a heated canyon. No build step or dependencies are required.

## Run

Open `index.html` in a modern browser.

## Controls

- Move with the arrow keys or **W**/**A**/**S**/**D**. Point or touch inside the canvas to steer horizontally.
- Movement is inertia-smoothed for keyboard and mouse/pointer input. Use **Tab**, **[**, or **]** to cycle and approach pyrometer stations; mouse-click a station panel or kiln zone to target it.
- Each kiln displays its target filament color. Select the matching red, blue, yellow, or green filament with **1–4** or by clicking a color button on its pyrometer.
- Move near a sheave and press **E** to calibrate its pyrometer, or click the pyrometer panel. Each zone has its own temperature, safe setpoint, heating rate, and cooling rate; a correct match drives its temperature toward that setpoint.
- Select **How to play** below the canvas for a five-step interactive tutorial covering movement, calibration, color matching, temperature regulation, and core safety. Use Back/Next to navigate; opening it during a flight pauses the game.
- Level 1 is a guided, calm starter stage with stable conveyors and crosswind disabled. Match each kiln's target filament and calibrate both zones; incorrect matches do not count, and the challenge banner tracks your progress. Each pyrometer shows its zone, target color, selected filament, and live kiln temperature.
- The HUD shows the level, points, each core's safety status, zone progress, activation count, frost collected, and both conveyor directions. Correct matches earn 100 points; keeping both kiln zones and cores safe earns 5 points per second.
- Levels configured for conveyor reversal flip both adjacent belts every third success; belt cargo and nearby gondola drift follow the new direction.
- Level 1 has a 60-second survival objective. Regulate both kiln zones and finish with every zone and core safe to win; a melted core or an incomplete/unsafe objective at the deadline ends the run. The result screen offers a Level 1 retry and starts Level 2.
- Level 2, Summit Crossing, expands the route to four kiln zones and four pyrometer stations. Narrow platforms, four conveyors, moving gondolas, belt reversals every third activation, and active crosswind make the 75-second objective more challenging.
- Pyrometer stations are linked nodes: each node has an independent filament allowance, target temperature, and activation state. Match a node's kiln target to activate it and transmit a network signal to its linked nodes.
- Level 2 uses active cable sway: wind strength, sway angle, and sway speed vary during the run. Gondola cabins and suspended pyrometer platforms shift horizontally; crosswind also adds drift without removing arrow/WASD or pointer responsiveness.
- Global pyrometer activations drive conveyor reversals. Every third activation reverses the conveyor pair adjacent to the activated node, and the reversal cycle plus every belt direction are shown in the HUD.
- Level 2 combines the full challenge: four linked nodes, distinct target filaments and temperatures, short 3.5-second regulation windows, four reversal-aware conveyors, moving gondolas, narrow platforms, active crosswind, and 75-second core protection.
- The complete HUD shows level, score, selected and target filament colors, kiln temperatures, core safety, activation count, individual conveyor directions, crosswind strength, gondola sway angle/status, zone regulation progress, and remaining stage time.
- The arcade main menu provides Play, Instructions, and Exit. P or Escape opens the pause menu; Resume, Restart Level, and Main Menu are available without losing reset safety.
- Press **Enter** or use the **Play** menu button to start. Restarts are available from the result and pause menus.
- Press **P** or **Escape** to pause or resume.

Collect the glowing frost and regulate both kiln zones before a fragile core reaches its melting threshold.
Each core displays its temperature tolerance and melt threshold. A kiln crossing its safe limit triggers a flashing warning; reaching the core's melt threshold ends the run.