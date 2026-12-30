(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const context = canvas.getContext("2d");
  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const keys = new Set();
  const pointer = { active: false, x: WIDTH / 2, y: 337 };
  const filamentTypes = [
    { id: "red", label: "R", color: "#f06461" },
    { id: "blue", label: "B", color: "#6bbdff" },
    { id: "yellow", label: "Y", color: "#f7ca61" },
    { id: "green", label: "G", color: "#78d39a" }
  ];
  const safeTemperatures = { blue: 30, green: 45, yellow: 65, red: 82 };
  const levelOne = {
    number: 1,
    title: "FIRST ASCENT",
    crosswindEnabled: false,
    conveyorReversalEnabled: false,
    fixedTargetColors: true,
    survivalDuration: 60
  };
  const levelTwo = {
    number: 2,
    title: "SUMMIT CROSSING",
    crosswindEnabled: true,
    conveyorReversalEnabled: true,
    fixedTargetColors: true,
    survivalDuration: 75,
    activationDuration: 3.5,
    windStrengthScale: 1.25,
    playerSpeedScale: 0.92
  };
  const tutorialSteps = [
    {
      title: "Move through the gondola",
      description: "Guide the operator around the work area and approach either kiln station. The gondola stays inside the screen and solid objects block your path.",
      controls: [
        { keys: "ARROWS / WASD", text: "Move in four directions." },
        { keys: "MOUSE / TOUCH", text: "Click or point to steer smoothly across the tramway." },
        { keys: "TAB / [ ]", text: "Cycle between pyrometer nodes and move toward each station." }
      ]
    },
    {
      title: "Use a sheave pyrometer",
      description: "Each interconnected node controls a different nearby kiln. Get close and press E, or click the panel to calibrate. Nodes show their own target temperature, allowed filaments, and active state.",
      controls: [
        { keys: "E", text: "Calibrate the nearest pyrometer when close." },
        { keys: "CLICK", text: "Click a pyrometer panel to calibrate it." }
      ]
    },
    {
      title: "Match the target filament",
      description: "Read the target color shown by each kiln, then select that allowed color on its node. Correct matches activate the node and send a signal to linked nodes; wrong colors report the needed filament.",
      controls: [
        { keys: "1–4", text: "Select red, blue, yellow, or green on the nearest pyrometer." },
        { keys: "CLICK COLOR", text: "Click a colored filament button on either panel." }
      ]
    },
    {
      title: "Regulate kiln temperature",
      description: "A correct match activates regulation for a short window and moves the kiln toward that filament's safe setpoint. Choose the matching target again when regulation expires.",
      controls: [
        { keys: "MATCH", text: "Correct color starts temperature regulation." },
        { keys: "READINGS", text: "Compare each kiln's live temperature with its target." }
      ]
    },
    {
      title: "Protect the fragile cores",
      description: "Regulate all zones and protect every core until the survival timer ends. Crosswind may sway cabins and suspended platforms while still allowing controlled movement. A flashing CORE WARNING means a kiln is over its safe limit or a core is nearing its melt threshold.",
      controls: [
        { keys: "HUD", text: "Track time, points, zone progress, and core status." },
        { keys: "FROST", text: "Steer through glowing frost; a melted core ends the run." }
      ]
    }
  ];
  const tutorialDialog = document.getElementById("tutorial-dialog");
  const tutorialTitle = document.getElementById("tutorial-title");
  const tutorialDescription = document.getElementById("tutorial-description");
  const tutorialControlList = document.getElementById("tutorial-controls");
  const tutorialStepCount = document.getElementById("tutorial-step-count");
  const tutorialProgress = document.getElementById("tutorial-progress");
  const tutorialBack = document.getElementById("tutorial-back");
  const tutorialNext = document.getElementById("tutorial-next");
  const tutorialFinish = document.getElementById("tutorial-finish");
  const resultDialog = document.getElementById("result-dialog");
  const resultTitle = document.getElementById("result-title");
  const resultDescription = document.getElementById("result-description");
  const resultRetry = document.getElementById("result-retry");
  const resultLevelTwo = document.getElementById("result-level-two");
  const resultBack = document.getElementById("result-back");
  const mainMenu = document.getElementById("main-menu");
  const pauseMenu = document.getElementById("pause-menu");
  let tutorialStep = 0;
  let tutorialReturnScreen = "title";

  const state = {
    screen: "title",
    level: levelOne,
    failedZone: "",
    failureReason: "",
    elapsed: 0,
    score: 0,
    frostCollected: 0,
    safeScoreTimer: 0,
    heat: 36,
    activationCount: 0,
    selectedPyrometerIndex: 0,
    reversalCycle: 0,
    reversalGroups: [],
    lastReversedActivation: 0,
    conveyorEventTimer: 0,
    crosswind: 0,
    windStrength: 0,
    swayAngle: 0,
    swaySpeed: 0.72,
    gondolas: [
      { x: 276, phase: 0, scale: 0.8, color: "#c8d9d8" },
      { x: 703, phase: 1.8, scale: 0.76, color: "#e2b580" }
    ],
    conveyors: [
      { x: 75, direction: 1, cargoPositions: [12, 44, 76] },
      { x: WIDTH - 75, direction: -1, cargoPositions: [12, 44, 76] }
    ],
    spawnTimer: 0,
    lastFrame: 0,
    gondola: {
      x: WIDTH / 2,
      y: 337,
      velocityX: 0,
      velocityY: 0,
      speed: 390,
      verticalSpeed: 220,
      animation: "idle",
      animationTime: 0,
      interactionTimer: 0,
      interactionCooldown: 0,
      facing: 1
    },
    kilnZones: [
      {
        x: 75,
        label: "HIGH CAMP",
        initialTemperature: 36,
        temperature: 36,
        initialTargetFilament: "green",
        targetTemperature: 45,
        heatingRate: 1.2,
        coolingRate: 7.5,
        safeLimit: 88,
        targetFilament: "green",
        regulatedOnce: false,
        regulatedTimer: 0,
        feedback: "READY",
        feedbackTimer: 0,
        core: { temperature: 36, temperatureTolerance: 8, meltingThreshold: 105, responseRate: 0.9, warning: false }
      },
      {
        x: WIDTH - 75,
        label: "KILN HOUSE",
        initialTemperature: 60,
        temperature: 60,
        initialTargetFilament: "yellow",
        targetTemperature: 65,
        heatingRate: 1.4,
        coolingRate: 9.2,
        safeLimit: 92,
        targetFilament: "yellow",
        regulatedOnce: false,
        regulatedTimer: 0,
        feedback: "READY",
        feedbackTimer: 0,
        core: { temperature: 60, temperatureTolerance: 10, meltingThreshold: 112, responseRate: 0.75, warning: false }
      }
    ],
    pyrometers: [
      { id: "N1", label: "NORTH NODE", x: 266, zoneIndex: 0, temperature: 36, filament: "green", allowedFilaments: ["green", "blue"], targetTemperature: 45, activated: false, activationTimer: 0, adjacentConveyors: [0], networkLinks: ["N2"], networkPulse: 0, feedback: "READY", feedbackTimer: 0 },
      { id: "N2", label: "RIDGE NODE", x: 694, zoneIndex: 1, temperature: 60, filament: "yellow", allowedFilaments: ["yellow", "red"], targetTemperature: 65, activated: false, activationTimer: 0, adjacentConveyors: [1], networkLinks: ["N1"], networkPulse: 0, feedback: "READY", feedbackTimer: 0 }
    ],
    frost: []
  };

  const mountainLayers = [
    { base: 421, color: "#91aebc", shade: "#7896a8", snow: "#e7f2ef", peaks: [[-90, 145], [95, 205], [283, 160], [470, 235], [665, 175], [845, 220], [1040, 155]] },
    { base: 477, color: "#637f91", shade: "#526c80", snow: "#d9e8e7", peaks: [[-120, 115], [80, 175], [255, 130], [440, 195], [605, 142], [790, 184], [1000, 135]] }
  ];
  const cliffProfiles = [
    [[0, 446], [75, 421], [142, 450], [207, 437], [265, 481], [320, 496], [382, HEIGHT]],
    [[574, HEIGHT], [626, 494], [687, 471], [748, 432], [817, 452], [880, 419], [WIDTH, 442]]
  ];

  function updateLevelChrome() {
    const edition = document.querySelector(".edition");
    const footerNote = document.querySelector(".footer-note");
    if (edition) {
      edition.textContent = state.level.number === 2
        ? "LEVEL 2 · SUMMIT CROSSING"
        : "LEVEL 1 · FIRST ASCENT";
    }
    if (footerNote) {
      footerNote.textContent = state.level.number === 2
        ? "Level 2 · Reversing belts · Crosswind active · 4 linked nodes"
        : "Level 1 · Stable belts · Crosswind off · 2 linked nodes";
    }
  }

  function resetGame() {
    state.screen = "playing";
    keys.clear();
    pointer.active = false;
    pointer.x = WIDTH / 2;
    pointer.y = 337;
    mainMenu.hidden = true;
    pauseMenu.hidden = true;
    updateLevelChrome();
    state.failedZone = "";
    state.failureReason = "";
    state.elapsed = 0;
    state.score = 0;
    state.frostCollected = 0;
    state.safeScoreTimer = 0;
    state.heat = 0;
    state.activationCount = 0;
    state.selectedPyrometerIndex = 0;
    state.reversalCycle = 0;
    state.reversalGroups = [];
    state.lastReversedActivation = 0;
    state.conveyorEventTimer = 0;
    state.crosswind = 0;
    state.windStrength = state.level.crosswindEnabled ? 72 : 0;
    state.swayAngle = 0;
    state.swaySpeed = state.level.crosswindEnabled ? 0.72 : 0;

    if (state.level.number === 2) {
      state.conveyors.splice(0, state.conveyors.length,
        { x: 90, direction: 1, cargoPositions: [8, 32, 56, 80] },
        { x: 335, direction: -1, cargoPositions: [4, 27, 52, 76] },
        { x: 625, direction: 1, cargoPositions: [10, 36, 61, 84] },
        { x: 870, direction: -1, cargoPositions: [7, 30, 55, 79] }
      );
      state.kilnZones.splice(0, state.kilnZones.length,
        { x: 90, label: "ICE WORKS", initialTemperature: 38, temperature: 38, initialTargetFilament: "green", targetTemperature: 45, heatingRate: 1.55, coolingRate: 8.4, safeLimit: 84, targetFilament: "green", regulatedOnce: false, regulatedTimer: 0, feedback: "READY", feedbackTimer: 0, core: { temperature: 38, temperatureTolerance: 7, meltingThreshold: 101, responseRate: 0.95, warning: false } },
        { x: 335, label: "SHEAVE EAST", initialTemperature: 64, temperature: 64, initialTargetFilament: "yellow", targetTemperature: 65, heatingRate: 1.75, coolingRate: 9.2, safeLimit: 88, targetFilament: "yellow", regulatedOnce: false, regulatedTimer: 0, feedback: "READY", feedbackTimer: 0, core: { temperature: 64, temperatureTolerance: 8, meltingThreshold: 106, responseRate: 0.82, warning: false } },
        { x: 625, label: "RIDGE KILN", initialTemperature: 72, temperature: 72, initialTargetFilament: "red", targetTemperature: 82, heatingRate: 1.9, coolingRate: 10.2, safeLimit: 94, targetFilament: "red", regulatedOnce: false, regulatedTimer: 0, feedback: "READY", feedbackTimer: 0, core: { temperature: 72, temperatureTolerance: 9, meltingThreshold: 112, responseRate: 0.78, warning: false } },
        { x: 870, label: "SUMMIT CORE", initialTemperature: 44, temperature: 44, initialTargetFilament: "blue", targetTemperature: 30, heatingRate: 1.5, coolingRate: 7.8, safeLimit: 82, targetFilament: "blue", regulatedOnce: false, regulatedTimer: 0, feedback: "READY", feedbackTimer: 0, core: { temperature: 44, temperatureTolerance: 7, meltingThreshold: 100, responseRate: 0.88, warning: false } }
      );
      state.pyrometers.splice(0, state.pyrometers.length,
          { id: "N1", label: "ICE NODE", x: 205, zoneIndex: 0, temperature: 38, filament: "green", allowedFilaments: ["green", "blue"], targetTemperature: 45, activated: false, activationTimer: 0, adjacentConveyors: [0, 1], networkLinks: ["N2"], networkPulse: 0, feedback: "READY", feedbackTimer: 0 },
          { id: "N2", label: "EAST NODE", x: 405, zoneIndex: 1, temperature: 64, filament: "yellow", allowedFilaments: ["yellow", "red"], targetTemperature: 65, activated: false, activationTimer: 0, adjacentConveyors: [0, 1], networkLinks: ["N1", "N3"], networkPulse: 0, feedback: "READY", feedbackTimer: 0 },
          { id: "N3", label: "RIDGE NODE", x: 555, zoneIndex: 2, temperature: 72, filament: "red", allowedFilaments: ["red", "yellow"], targetTemperature: 82, activated: false, activationTimer: 0, adjacentConveyors: [2, 3], networkLinks: ["N2", "N4"], networkPulse: 0, feedback: "READY", feedbackTimer: 0 },
          { id: "N4", label: "SUMMIT NODE", x: 755, zoneIndex: 3, temperature: 44, filament: "blue", allowedFilaments: ["blue", "green"], targetTemperature: 30, activated: false, activationTimer: 0, adjacentConveyors: [2, 3], networkLinks: ["N3"], networkPulse: 0, feedback: "READY", feedbackTimer: 0 }
      );
      state.gondolas.splice(0, state.gondolas.length,
        { x: 170, baseX: 170, range: 74, phase: 0, scale: 0.72, color: "#c8d9d8" },
        { x: 480, baseX: 480, range: 86, phase: 1.4, scale: 0.76, color: "#e2b580" },
        { x: 690, baseX: 690, range: 68, phase: 2.8, scale: 0.72, color: "#a9f1fb" },
        { x: 790, baseX: 790, range: 58, phase: 4.1, scale: 0.68, color: "#d8c5ef" }
      );
    } else {
      state.conveyors.splice(0, state.conveyors.length,
        { x: 75, direction: 1, cargoPositions: [12, 44, 76] },
        { x: WIDTH - 75, direction: -1, cargoPositions: [12, 44, 76] }
      );
      state.kilnZones.splice(0, state.kilnZones.length,
        { x: 75, label: "HIGH CAMP", initialTemperature: 36, temperature: 36, initialTargetFilament: "green", targetTemperature: 45, heatingRate: 1.2, coolingRate: 7.5, safeLimit: 88, targetFilament: "green", regulatedOnce: false, regulatedTimer: 0, feedback: "READY", feedbackTimer: 0, core: { temperature: 36, temperatureTolerance: 8, meltingThreshold: 105, responseRate: 0.9, warning: false } },
        { x: WIDTH - 75, label: "KILN HOUSE", initialTemperature: 60, temperature: 60, initialTargetFilament: "yellow", targetTemperature: 65, heatingRate: 1.4, coolingRate: 9.2, safeLimit: 92, targetFilament: "yellow", regulatedOnce: false, regulatedTimer: 0, feedback: "READY", feedbackTimer: 0, core: { temperature: 60, temperatureTolerance: 10, meltingThreshold: 112, responseRate: 0.75, warning: false } }
      );
      state.pyrometers.splice(0, state.pyrometers.length,
        { id: "N1", label: "NORTH NODE", x: 266, zoneIndex: 0, temperature: 36, filament: "green", allowedFilaments: ["green", "blue"], targetTemperature: 45, activated: false, activationTimer: 0, adjacentConveyors: [0], networkLinks: ["N2"], networkPulse: 0, feedback: "READY", feedbackTimer: 0 },
        { id: "N2", label: "RIDGE NODE", x: 694, zoneIndex: 1, temperature: 60, filament: "yellow", allowedFilaments: ["yellow", "red"], targetTemperature: 65, activated: false, activationTimer: 0, adjacentConveyors: [1], networkLinks: ["N1"], networkPulse: 0, feedback: "READY", feedbackTimer: 0 }
      );
      state.gondolas.splice(0, state.gondolas.length,
        { x: 276, baseX: 276, range: 0, phase: 0, scale: 0.8, color: "#c8d9d8" },
        { x: 703, baseX: 703, range: 0, phase: 1.8, scale: 0.76, color: "#e2b580" }
      );
    }

    state.conveyors.forEach((conveyor) => {
      conveyor.direction = conveyor.x < WIDTH / 2 ? 1 : -1;
      conveyor.reversalCount = 0;
      conveyor.lastReversedActivation = 0;
      if (!conveyor.cargoPositions) conveyor.cargoPositions = [12, 44, 76];
    });
    state.spawnTimer = 0.3;
    state.gondola.x = WIDTH / 2;
    state.gondola.y = 337;
    state.gondola.velocityX = 0;
    state.gondola.velocityY = 0;
    state.gondola.animation = "idle";
    state.gondola.facing = 1;
    state.gondola.interactionTimer = 0;
    state.gondola.interactionCooldown = 0;
    state.kilnZones.forEach((zone) => {
      zone.temperature = zone.initialTemperature;
      zone.targetFilament = state.level.fixedTargetColors
        ? zone.initialTargetFilament
        : recommendedFilament(zone.temperature);
      zone.targetTemperature = safeTemperatures[zone.targetFilament];
      zone.regulatedOnce = false;
      zone.regulatedTimer = 0;
      zone.feedback = "READY";
      zone.feedbackTimer = 0;
      zone.core.temperature = zone.initialTemperature;
      zone.core.warning = false;
    });
    state.pyrometers.forEach((pyrometer) => {
      pyrometer.temperature = state.kilnZones[pyrometer.zoneIndex].temperature;
      pyrometer.filament = state.kilnZones[pyrometer.zoneIndex].initialTargetFilament;
      pyrometer.targetTemperature = state.kilnZones[pyrometer.zoneIndex].targetTemperature;
      pyrometer.activated = false;
      pyrometer.activationTimer = 0;
      pyrometer.networkPulse = 0;
      pyrometer.feedback = "READY";
      pyrometer.feedbackTimer = 0;
    });
    state.heat = Math.max(...state.kilnZones.map((zone) => zone.temperature));
    state.frost = [];
    for (let i = 0; i < (state.level.number === 2 ? 7 : 4); i += 1) spawnFrost();
  }

  function spawnFrost() {
    state.frost.push({
      x: 160 + Math.random() * (WIDTH - 320),
      y: 286 + Math.random() * 52,
      phase: Math.random() * Math.PI * 2
    });
  }

  function recommendedFilament(temperature) {
    if (temperature < 35) return "blue";
    if (temperature < 55) return "green";
    if (temperature < 75) return "yellow";
    return "red";
  }

  function isZoneSafe(zone) {
    return zone.temperature <= zone.safeLimit && !zone.core.warning;
  }

  function showRunResult() {
    const won = state.screen === "won";
    resultTitle.textContent = won
      ? `Level ${state.level.number} complete`
      : state.failedZone
        ? "Core melted"
        : "Objective incomplete";
    resultDescription.textContent = won
      ? `${state.kilnZones.length} kiln zones regulated and every core safe. Final score: ${state.score}.`
      : `${state.failureReason} Score: ${state.score}.`;
    resultRetry.textContent = `Retry Level ${state.level.number}`;
    resultLevelTwo.hidden = !won || state.level.number === 2;
    resultBack.hidden = true;
    if (!resultDialog.open) resultDialog.showModal();
  }

  function selectFilament(pyrometer, index) {
    const filament = filamentTypes[index];
    if (!pyrometer.allowedFilaments.includes(filament.id)) {
      pyrometer.feedback = `NODE LIMIT · ${filament.label}`;
      pyrometer.feedbackTimer = 1.2;
    } else {
      pyrometer.filament = filament.id;
      pyrometer.feedback = `${filament.label} FILAMENT`;
      pyrometer.feedbackTimer = 1.2;
    }
    state.gondola.interactionTimer = 0.42;
  }

  function reverseAdjacentConveyors(pyrometer) {
    const adjacentIndexes = pyrometer.adjacentConveyors || [];
    const reversedIndexes = [];
    adjacentIndexes.forEach((index) => {
      const conveyor = state.conveyors[index];
      if (conveyor) {
        conveyor.direction *= -1;
        conveyor.reversalCount = (conveyor.reversalCount || 0) + 1;
        conveyor.lastReversedActivation = state.activationCount;
        reversedIndexes.push(index);
      }
    });
    state.reversalCycle = Math.floor(state.activationCount / 3);
    state.reversalGroups = reversedIndexes;
    state.lastReversedActivation = state.activationCount;
    state.conveyorEventTimer = 3.5;
    pyrometer.feedback = `ADJACENT BELTS ${reversedIndexes.map((index) => index + 1).join("+")} REVERSED`;
    pyrometer.feedbackTimer = 3.5;
  }

  function calibratePyrometer(pyrometer) {
    const zone = state.kilnZones[pyrometer.zoneIndex];
    const matched = pyrometer.filament === zone.targetFilament;
    if (matched) {
      zone.targetTemperature = safeTemperatures[zone.targetFilament];
      pyrometer.targetTemperature = zone.targetTemperature;
      const activationDuration = state.level.activationDuration || 5;
      zone.regulatedTimer = activationDuration;
      zone.feedback = "ZONE REGULATED";
      zone.feedbackTimer = activationDuration;
      pyrometer.activated = true;
      pyrometer.activationTimer = activationDuration;
      pyrometer.feedback = "MATCH · REGULATED";
      pyrometer.networkPulse = 2.5;
      pyrometer.networkLinks.forEach((nodeId) => {
        const linked = state.pyrometers.find((node) => node.id === nodeId);
        if (linked) {
          linked.networkPulse = Math.max(linked.networkPulse, 1.8);
          linked.feedback = "NETWORK SIGNAL";
          linked.feedbackTimer = 1.8;
        }
      });
      state.activationCount += 1;
      state.score += 100;
      zone.regulatedOnce = true;
      if (state.activationCount % 3 === 0 && state.level.conveyorReversalEnabled) {
        reverseAdjacentConveyors(pyrometer);
      }
    } else {
      zone.feedback = `NEED ${zone.targetFilament.toUpperCase()}`;
      zone.feedbackTimer = 1.5;
      pyrometer.feedback = `SELECT ${zone.targetFilament.toUpperCase()}`;
    }
    pyrometer.feedbackTimer = matched ? 5 : 1.5;
    state.gondola.interactionTimer = 0.85;
    state.gondola.interactionCooldown = 1.6;
  }

  function getCabinSwayX(gondola, index) {
    if (!state.level.crosswindEnabled) return 0;
    const windOffset = Math.sin(state.swayAngle * Math.PI / 180) *
      (24 + (state.windStrength / 100) * 18);
    const cabinOscillation = Math.sin(state.elapsed * state.swaySpeed + gondola.phase) *
      (4 + index * 0.6);
    return windOffset + cabinOscillation;
  }

  function getSolidObjects(time) {
    const objects = [];
    state.kilnZones.forEach((zone) => {
      objects.push({ type: "kiln station", left: zone.x - 51, top: 235, right: zone.x + 51, bottom: 313 });
    });
    state.conveyors.forEach((conveyor) => {
      objects.push({
        type: "conveyor belt",
        left: conveyor.x - 48,
        top: 313,
        right: conveyor.x + 48,
        bottom: 328
      });
    });
    state.pyrometers.forEach((pyrometer, index) => {
      const swayX = getPyrometerSwayX(pyrometer, index);
      objects.push({
        type: "pyrometer housing",
        left: swayX - 64,
        top: 403,
        right: swayX + 64,
        bottom: 491
      });
    });
    state.pyrometers.forEach((pyrometer, index) => {
      const platformWidth = state.level.number === 2 ? 54 : 82;
      const swayX = getPyrometerSwayX(pyrometer, index);
      objects.push({ type: "service platform", left: swayX - platformWidth, top: 462, right: swayX + platformWidth, bottom: 476 });
    });
    state.gondolas.forEach((gondola, index) => {
      const scale = gondola.scale;
      const sway = Math.sin(time * state.swaySpeed + gondola.phase) * 2;
      const cabinX = gondola.x + getCabinSwayX(gondola, index);
      const centerY = cableY(cabinX) + 32 + sway;
      const halfWidth = (state.level.number === 2 ? 17 : 22) * scale;
      objects.push({
        type: "gondola platform",
        left: cabinX - halfWidth,
        top: centerY - 13 * scale,
        right: cabinX + halfWidth,
        bottom: centerY + 16 * scale
      });
    });
    return objects;
  }

  function boxesOverlap(first, second) {
    return first.left < second.right && first.right > second.left &&
      first.top < second.bottom && first.bottom > second.top;
  }

  function cliffTopAt(profile, x) {
    for (let index = 0; index < profile.length - 1; index += 1) {
      const start = profile[index];
      const end = profile[index + 1];
      if (x >= start[0] && x <= end[0]) {
        const progress = (x - start[0]) / (end[0] - start[0]);
        return start[1] + (end[1] - start[1]) * progress;
      }
    }
    return null;
  }

  function intersectsCliff(player) {
    for (const profile of cliffProfiles) {
      let highestSurface = HEIGHT;
      const left = Math.max(player.left, profile[0][0]);
      const right = Math.min(player.right, profile[profile.length - 1][0]);
      for (let x = left; x <= right; x += 4) {
        const surface = cliffTopAt(profile, x);
        if (surface !== null) highestSurface = Math.min(highestSurface, surface);
      }
      if (highestSurface < HEIGHT && player.bottom > highestSurface && player.top < HEIGHT) return true;
    }
    return false;
  }

  function collidesAt(x, y, time) {
    const player = { left: x - 37, right: x + 37, top: y - 25, bottom: y + 26 };
    if (x - 39 < 0 || x + 39 > WIDTH || y - 25 < 0 || y + 26 > HEIGHT) return true;
    if (intersectsCliff(player)) return true;
    return getSolidObjects(time).some((object) => boxesOverlap(player, object));
  }

  function moveGondola(deltaX, deltaY, time) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(deltaX), Math.abs(deltaY)) / 6));
    const stepX = deltaX / steps;
    const stepY = deltaY / steps;
    for (let step = 0; step < steps; step += 1) {
      const nextX = Math.max(39, Math.min(WIDTH - 39, state.gondola.x + stepX));
      if (!collidesAt(nextX, state.gondola.y, time)) state.gondola.x = nextX;

      const minimumY = cableY(state.gondola.x) + 31;
      const nextY = Math.max(minimumY, Math.min(HEIGHT - 26, state.gondola.y + stepY));
      if (!collidesAt(state.gondola.x, nextY, time)) state.gondola.y = nextY;
    }
  }

  function getPyrometerSwayX(pyrometer, index) {
    if (state.level.crosswindEnabled) {
      const swayOffset = Math.sin(state.swayAngle * Math.PI / 180) * 34;
      const oscillation = Math.sin(state.elapsed * state.swaySpeed + index * 1.37) * 5;
      return pyrometer.x + swayOffset + oscillation;
    }
    return pyrometer.x;
  }

  function nearestPyrometer() {
    return state.pyrometers.reduce((nearest, current) =>
      Math.abs(getPyrometerSwayX(current, state.pyrometers.indexOf(current)) - state.gondola.x) <
      Math.abs(getPyrometerSwayX(nearest, state.pyrometers.indexOf(nearest)) - state.gondola.x)
        ? current
        : nearest
    );
  }

  function getConveyorDrift(x, y, delta) {
    const playerTop = y - 25;
    const playerBottom = y + 26;
    return state.conveyors.reduce((drift, conveyor) => {
      const beltTop = 313;
      const beltBottom = 328;
      if (playerTop >= beltBottom || playerBottom <= beltTop) return drift;

      const distance = Math.abs(x - conveyor.x);
      const contactRange = 103;
      if (distance >= contactRange) return drift;
      const strength = Math.min(1, (contactRange - distance) / 16);
      return drift + conveyor.direction * 65 * delta * strength;
    }, 0);
  }

  function update(delta, time) {
    if (state.screen !== "playing" || delta <= 0) return;

    state.elapsed += delta;
    state.conveyorEventTimer = Math.max(0, state.conveyorEventTimer - delta);
    if (state.level.crosswindEnabled) {
      const gust = Math.sin(state.elapsed * 0.31) * 18;
      const turbulence = Math.sin(state.elapsed * 1.17 + 1.4) * 7;
      const windStrengthScale = state.level.windStrengthScale || 1;
      state.windStrength = Math.max(18, Math.min(100,
        (58 + gust + turbulence) * windStrengthScale));
      state.swayAngle += ((Math.sin(state.elapsed * state.swaySpeed) *
        (state.windStrength / 100) * 9) - state.swayAngle) *
        Math.min(1, delta * 2.4);
      state.crosswind = Math.sin(state.elapsed * state.swaySpeed) *
        (18 + state.windStrength * 0.16);
    } else {
      state.crosswind = 0;
      state.windStrength = 0;
      state.swayAngle += (0 - state.swayAngle) * Math.min(1, delta * 3);
    }
    if (state.level.number === 2) {
      state.gondolas.forEach((gondola) => {
        if (gondola.baseX !== undefined) {
          gondola.x = gondola.baseX + Math.sin(state.elapsed * 0.38 + gondola.phase) * gondola.range;
        }
      });
    }
    state.conveyors.forEach((conveyor) => {
      conveyor.cargoPositions = conveyor.cargoPositions.map((position) =>
        (position + conveyor.direction * 72 * delta + 94) % 94
      );
    });
    state.spawnTimer -= delta;
    if (state.spawnTimer <= 0 && state.frost.length < (state.level.number === 2 ? 9 : 5)) {
      spawnFrost();
      state.spawnTimer = 1.15;
    }

    const direction = Number(keys.has("arrowright") || keys.has("d")) -
      Number(keys.has("arrowleft") || keys.has("a"));
    const verticalDirection = Number(keys.has("arrowdown") || keys.has("s")) -
      Number(keys.has("arrowup") || keys.has("w"));
    let movingHorizontally = direction !== 0;
    const playerSpeedScale = state.level.playerSpeedScale || 1;
    let desiredVelocityX = direction * state.gondola.speed * playerSpeedScale;
    let desiredVelocityY = verticalDirection * state.gondola.verticalSpeed;
    if (pointer.active && direction === 0) {
      const difference = pointer.x - state.gondola.x;
      movingHorizontally = Math.abs(difference) > 1;
      if (movingHorizontally) state.gondola.facing = Math.sign(difference);
      desiredVelocityX = Math.sign(difference) *
        Math.min(state.gondola.speed * playerSpeedScale, Math.abs(difference) * 5.5);
      if (verticalDirection === 0) {
        const verticalDifference = pointer.y - state.gondola.y;
        desiredVelocityY = Math.sign(verticalDifference) *
          Math.min(state.gondola.verticalSpeed, Math.abs(verticalDifference) * 5);
      }
    }
    const conveyorDrift = getConveyorDrift(state.gondola.x, state.gondola.y, delta);
    desiredVelocityX += conveyorDrift / delta;
    if (Math.abs(conveyorDrift) > 0) {
      movingHorizontally = true;
      state.gondola.facing = Math.sign(desiredVelocityX || conveyorDrift);
    }
    if (direction !== 0) state.gondola.facing = direction;
    if (state.crosswind !== 0) desiredVelocityX += state.crosswind;
    const smoothing = 1 - Math.exp(-12 * delta);
    state.gondola.velocityX += (desiredVelocityX - state.gondola.velocityX) * smoothing;
    state.gondola.velocityY += (desiredVelocityY - state.gondola.velocityY) *
      (1 - Math.exp(-14 * delta));
    moveGondola(
      state.gondola.velocityX * delta,
      state.gondola.velocityY * delta,
      time
    );
    state.gondola.animationTime += delta;
    state.gondola.interactionTimer = Math.max(0, state.gondola.interactionTimer - delta);
    state.gondola.interactionCooldown = Math.max(0, state.gondola.interactionCooldown - delta);
    state.gondola.animation = state.gondola.interactionTimer > 0
      ? "interacting"
      : movingHorizontally || verticalDirection !== 0
        ? "walking"
        : "idle";
    state.kilnZones.forEach((zone) => {
      if (zone.regulatedTimer > 0) {
        const difference = zone.targetTemperature - zone.temperature;
        const rate = difference > 0 ? zone.heatingRate : zone.coolingRate;
        zone.temperature += Math.sign(difference) *
          Math.min(Math.abs(difference), rate * delta);
        zone.regulatedTimer = Math.max(0, zone.regulatedTimer - delta);
      } else {
        zone.temperature = Math.min(120, zone.temperature + zone.heatingRate * delta);
        if (!state.level.fixedTargetColors) {
          zone.targetFilament = recommendedFilament(zone.temperature);
        }
        zone.targetTemperature = safeTemperatures[zone.targetFilament];
      }
      zone.feedbackTimer = Math.max(0, zone.feedbackTimer - delta);
      zone.core.temperature += (zone.temperature - zone.core.temperature) *
        Math.min(1, zone.core.responseRate * delta);
      zone.core.warning = zone.temperature > zone.safeLimit ||
        zone.core.temperature + zone.core.temperatureTolerance >= zone.core.meltingThreshold;
    });
    state.pyrometers.forEach((pyrometer) => {
      pyrometer.temperature = state.kilnZones[pyrometer.zoneIndex].temperature;
      pyrometer.feedbackTimer = Math.max(0, pyrometer.feedbackTimer - delta);
      pyrometer.activationTimer = Math.max(0, pyrometer.activationTimer - delta);
      pyrometer.networkPulse = Math.max(0, pyrometer.networkPulse - delta);
      if (pyrometer.activationTimer <= 0) pyrometer.activated = false;
    });

    state.frost = state.frost.filter((item) => {
      const dx = item.x - state.gondola.x;
      const dy = item.y - state.gondola.y;
      if (Math.hypot(dx, dy) < 38) {
        state.frostCollected += 1;
        state.kilnZones.forEach((zone) => {
          zone.temperature = Math.max(0, zone.temperature - 17);
          zone.core.temperature = Math.max(0, zone.core.temperature - 8);
          if (zone.regulatedTimer <= 0 && !state.level.fixedTargetColors) {
            zone.targetFilament = recommendedFilament(zone.temperature);
            zone.targetTemperature = safeTemperatures[zone.targetFilament];
          }
        });
        return false;
      }
      return true;
    });

    if (state.kilnZones.every(isZoneSafe)) {
      state.safeScoreTimer += delta;
      while (state.safeScoreTimer >= 1) {
        state.score += 5;
        state.safeScoreTimer -= 1;
      }
    } else {
      state.safeScoreTimer = 0;
    }

    state.heat = Math.max(...state.kilnZones.map((zone) => zone.temperature));
    const failedZone = state.kilnZones.find((zone) =>
      zone.core.temperature >= zone.core.meltingThreshold
    );
    if (failedZone) {
      state.failedZone = failedZone.label;
      state.screen = "gameover";
      state.failureReason = `${failedZone.label} fragile core reached its melting threshold.`;
      showRunResult();
    } else if (state.elapsed >= state.level.survivalDuration) {
      const allZonesRegulated = state.kilnZones.every((zone) => zone.regulatedOnce);
      if (allZonesRegulated && state.kilnZones.every(isZoneSafe)) {
        state.screen = "won";
      } else {
        state.screen = "gameover";
        state.failureReason = allZonesRegulated
          ? "The survival objective ended before every kiln and core was safe."
          : "The survival objective expired before both kiln zones were regulated.";
      }
      showRunResult();
    }
  }

  function drawBackground(time) {
    const sky = context.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, "#7ca4ba");
    sky.addColorStop(0.48, "#bbd0d5");
    sky.addColorStop(0.82, "#f1d4bb");
    sky.addColorStop(1, "#e5b99d");
    context.fillStyle = sky;
    context.fillRect(0, 0, WIDTH, HEIGHT);

    const glow = context.createRadialGradient(738, 160, 12, 738, 160, 150);
    glow.addColorStop(0, "rgba(255, 233, 199, 0.8)");
    glow.addColorStop(1, "rgba(255, 233, 199, 0)");
    context.fillStyle = glow;
    context.fillRect(570, 0, 340, 330);
    context.fillStyle = "rgba(255, 227, 186, 0.88)";
    context.beginPath();
    context.arc(738, 160, 32, 0, Math.PI * 2);
    context.fill();
    mountainLayers.forEach((layer, index) => {
      layer.peaks.forEach((peak, peakIndex) => {
        drawMountain(peak[0], layer.base, 250 + (peakIndex % 2) * 28, peak[1], layer);
      });
      if (index === 0) {
        const veil = context.createLinearGradient(0, 320, 0, 485);
        veil.addColorStop(0, "rgba(225, 238, 236, 0)");
        veil.addColorStop(1, "rgba(225, 238, 236, 0.28)");
        context.fillStyle = veil;
        context.fillRect(0, 320, WIDTH, 165);
      }
    });

    drawCloud((time * 9 + 125) % (WIDTH + 260) - 130, 132, 1.08, 0.32);
    drawCloud((time * 6 + 520) % (WIDTH + 300) - 150, 214, 1.35, 0.27);
    drawCloud((time * 11 + 870) % (WIDTH + 240) - 120, 288, 0.92, 0.22);
    drawCloud((WIDTH - time * 5 + 300) % (WIDTH + 280) - 140, 361, 1.7, 0.15);
    drawCliffs(time);
    drawCable();
    state.kilnZones.forEach((zone, index) => {
      drawStation(zone.x, zone, state.conveyors[Math.min(index, state.conveyors.length - 1)], time, index % 2 === 1);
    });
    drawPyrometers(time);
    state.gondolas.forEach((gondola, index) => {
      const cabinX = gondola.x + getCabinSwayX(gondola, index);
      drawCabin(cabinX, time + gondola.phase, gondola.scale, gondola.color);
    });
    drawSnowfall(time);
  }

  function drawMountain(x, base, width, height, layer) {
    const peakX = x + width * 0.48;
    const peakY = base - height;
    context.beginPath();
    context.moveTo(x, base);
    context.lineTo(x + width * 0.24, base - height * 0.34);
    context.lineTo(x + width * 0.37, base - height * 0.27);
    context.lineTo(peakX, peakY);
    context.lineTo(x + width * 0.61, base - height * 0.3);
    context.lineTo(x + width * 0.75, base - height * 0.22);
    context.lineTo(x + width, base);
    context.closePath();
    context.fillStyle = layer.color;
    context.fill();
    context.beginPath();
    context.moveTo(peakX, peakY);
    context.lineTo(x + width * 0.61, base - height * 0.3);
    context.lineTo(x + width, base);
    context.lineTo(x + width * 0.57, base);
    context.closePath();
    context.fillStyle = layer.shade;
    context.fill();
    context.beginPath();
    context.moveTo(peakX, peakY);
    context.lineTo(x + width * 0.39, base - height * 0.77);
    context.lineTo(x + width * 0.46, base - height * 0.81);
    context.lineTo(x + width * 0.43, base - height * 0.67);
    context.lineTo(x + width * 0.52, base - height * 0.73);
    context.lineTo(x + width * 0.6, base - height * 0.61);
    context.lineTo(x + width * 0.58, base - height * 0.43);
    context.closePath();
    context.fillStyle = layer.snow;
    context.fill();
  }

  function drawCloud(x, y, scale, opacity) {
    context.save();
    context.fillStyle = `rgba(246, 250, 246, ${opacity})`;
    context.beginPath();
    context.ellipse(x, y, 74 * scale, 17 * scale, 0, 0, Math.PI * 2);
    context.ellipse(x + 37 * scale, y - 8 * scale, 48 * scale, 20 * scale, 0, 0, Math.PI * 2);
    context.ellipse(x - 39 * scale, y - 5 * scale, 38 * scale, 15 * scale, 0, 0, Math.PI * 2);
    context.ellipse(x + 2 * scale, y + 3 * scale, 56 * scale, 12 * scale, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function cableY(x) {
    const progress = (x - 48) / (WIDTH - 96);
    return 288 + 37 * 2 * progress * (1 - progress);
  }

  function drawCable() {
    context.save();
    context.setLineDash([6, 8]);
    context.lineWidth = 1.5;
    state.pyrometers.forEach((pyrometer, index) => {
      pyrometer.networkLinks.forEach((nodeId) => {
        const linked = state.pyrometers.find((node) => node.id === nodeId);
        const linkedIndex = state.pyrometers.indexOf(linked);
        if (!linked || linkedIndex < index) return;
        const active = pyrometer.activated || linked.activated || pyrometer.networkPulse > 0 || linked.networkPulse > 0;
        context.strokeStyle = active ? "rgba(169, 241, 251, 0.82)" : "rgba(145, 167, 167, 0.32)";
        context.beginPath();
        const pyrometerX = getPyrometerSwayX(pyrometer, index);
        const linkedX = getPyrometerSwayX(linked, linkedIndex);
        context.moveTo(pyrometerX, cableY(pyrometerX) - 8);
        context.quadraticCurveTo((pyrometerX + linkedX) / 2, 270, linkedX, cableY(linkedX) - 8);
        context.stroke();
      });
    });
    context.restore();
    state.pyrometers.forEach((pyrometer, index) => {
      const x = getPyrometerSwayX(pyrometer, index);
      const y = cableY(x);
      const platformWidth = state.level.number === 2 ? 54 : 82;
      context.strokeStyle = "rgba(54, 72, 81, 0.78)";
      context.lineWidth = 7;
      context.beginPath();
      context.moveTo(x - 24, 468);
      context.lineTo(x - 11, y - 2);
      context.lineTo(x + 12, y - 2);
      context.lineTo(x + 28, 468);
      context.stroke();
      context.strokeStyle = "rgba(226, 238, 236, 0.55)";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x - 17, 440);
      context.lineTo(x - 8, y + 1);
      context.moveTo(x + 19, 440);
      context.lineTo(x + 8, y + 1);
      context.stroke();
      context.fillStyle = "#415a67";
      context.fillRect(x - 24, y - 8, 49, 8);
      context.fillStyle = "#c8d8d6";
      context.beginPath();
      context.arc(x - 8, y - 1, 4, 0, Math.PI * 2);
      context.arc(x + 8, y - 1, 4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#405964";
      context.fillRect(x - platformWidth, 462, platformWidth * 2, 12);
      context.fillStyle = "#d6e1dc";
      context.fillRect(x - platformWidth, 462, platformWidth * 2, 3);
      context.fillStyle = "#b9c9c4";
      context.fillRect(x - platformWidth + 6, 474, platformWidth * 2 - 12, 3);
    });

    context.strokeStyle = "rgba(40, 54, 67, 0.88)";
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(48, 288);
    context.quadraticCurveTo(WIDTH / 2, 325, WIDTH - 48, 288);
    context.stroke();
    context.strokeStyle = "#d6e0d9";
    context.lineWidth = 1.25;
    context.beginPath();
    context.moveTo(48, 287);
    context.quadraticCurveTo(WIDTH / 2, 324, WIDTH - 48, 287);
    context.stroke();
    context.strokeStyle = "rgba(234, 239, 230, 0.4)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(48, 293);
    context.quadraticCurveTo(WIDTH / 2, 330, WIDTH - 48, 293);
    context.stroke();
  }

  function drawPyrometers(time) {
    state.pyrometers.forEach((pyrometer, index) => {
      const x = getPyrometerSwayX(pyrometer, index);
      const y = 446;
      const zone = state.kilnZones[pyrometer.zoneIndex];
      const expected = zone.targetFilament;
      const activeColor = filamentTypes.find((filament) => filament.id === pyrometer.filament).color;

      context.fillStyle = "rgba(19, 34, 43, 0.96)";
      context.beginPath();
      context.roundRect(x - 64, y - 43, 128, 88, 8);
      context.fill();
      context.strokeStyle = "rgba(193, 218, 215, 0.82)";
      context.lineWidth = 2;
      context.stroke();
      context.fillStyle = "#637c82";
      context.fillRect(x - 58, y - 37, 116, 5);
      context.fillStyle = "#a9f1fb";
      context.fillRect(x - 49, y - 26, 5, 5);
      context.fillStyle = pyrometer.activated ? "#78d39a" : "#91a7a7";
      context.font = "7px 'DM Mono', monospace";
      context.textAlign = "right";
      context.fillText(pyrometer.activated ? "ACTIVE" : "STANDBY", x + 58, y - 20);
      context.textAlign = "left";

      context.fillStyle = "#c5d5d0";
      context.textAlign = "left";
      context.font = "9px 'DM Mono', monospace";
      context.fillText(`${pyrometer.id} · ${zone.label}`, x - 39, y - 20);
      context.fillStyle = filamentTypes.find((filament) => filament.id === expected).color;
      context.font = "500 15px 'DM Mono', monospace";
      context.fillText(`${Math.round(pyrometer.temperature)}°C`, x - 48, y + 1);
      context.fillStyle = filamentTypes.find((filament) => filament.id === expected).color;
      context.font = "7px 'DM Mono', monospace";
      context.fillText(`TARGET ${expected.toUpperCase()}`, x + 3, y - 2);
      context.fillStyle = activeColor;
      context.fillText(`SET ${pyrometer.filament.toUpperCase()}`, x + 3, y + 6);
      context.fillStyle = "#c5d5d0";
      context.fillText(`TARGET ${Math.round(pyrometer.targetTemperature)}°`, x - 48, y + 6);

      context.fillStyle = "rgba(8, 17, 26, 0.88)";
      context.beginPath();
      context.roundRect(x - 52, y + 8, 104, 24, 5);
      context.fill();
      filamentTypes.forEach((filament, filamentIndex) => {
        const buttonX = x - 36 + filamentIndex * 24;
        const selected = filament.id === pyrometer.filament;
        const allowed = pyrometer.allowedFilaments.includes(filament.id);
        if (!allowed) {
          context.strokeStyle = "rgba(145, 167, 167, 0.24)";
          context.lineWidth = 1;
          context.beginPath();
          context.arc(buttonX, y + 20, 8, 0, Math.PI * 2);
          context.stroke();
        }
        if (selected) {
          context.fillStyle = `${filament.color}36`;
          context.beginPath();
          context.arc(buttonX, y + 20, 10 + Math.sin(time * 4) * 0.6, 0, Math.PI * 2);
          context.fill();
        }
        context.save();
        context.globalAlpha = allowed ? 1 : 0.22;
        context.fillStyle = filament.color;
        context.beginPath();
        context.arc(buttonX, y + 20, selected ? 6 : 4.5, 0, Math.PI * 2);
        context.fill();
        if (selected) {
          context.strokeStyle = "#f4f5e9";
          context.lineWidth = 1;
          context.stroke();
        }
        context.restore();
      });

      context.fillStyle = pyrometer.feedbackTimer > 0 ? activeColor : "#91a7a7";
      context.font = "7px 'DM Mono', monospace";
      context.textAlign = "center";
      context.fillText(
        pyrometer.feedbackTimer > 0 ? pyrometer.feedback : "CLICK / 1-4 · E NEAR",
        x,
        y + 41
      );
    });
    context.textAlign = "left";
  }

  function drawStation(x, zone, conveyor, time, glowing) {
    const y = 278;
    const heat = glowing ? 1 + Math.sin(time * 2) * 0.12 : 0.58;
    context.fillStyle = "#526674";
    context.fillRect(x - 43, y - 20, 86, 69);
    context.fillStyle = "#364b58";
    context.fillRect(x - 35, y - 31, 70, 18);
    context.fillStyle = "#e5eeea";
    context.beginPath();
    context.moveTo(x - 43, y - 20);
    context.lineTo(x, y - 43);
    context.lineTo(x + 43, y - 20);
    context.closePath();
    context.fill();
    context.fillStyle = "#849aa0";
    context.beginPath();
    context.moveTo(x + 3, y - 41);
    context.lineTo(x + 43, y - 20);
    context.lineTo(x - 7, y - 20);
    context.closePath();
    context.fill();
    const target = filamentTypes.find((filament) => filament.id === zone.targetFilament);
    context.fillStyle = "#1c3039";
    context.beginPath();
    context.roundRect(x - 39, y - 37, 78, 17, 4);
    context.fill();
    context.fillStyle = target.color;
    context.beginPath();
    context.arc(x - 29, y - 28.5, 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#ecf1e9";
    context.textAlign = "left";
    context.font = "7px 'DM Mono', monospace";
    context.fillText(`TARGET ${target.id.toUpperCase()}`, x - 22, y - 26);

    context.fillStyle = "#253a47";
    context.fillRect(x - 30, y - 9, 60, 42);
    context.fillStyle = "#a9b9b8";
    context.fillRect(x - 25, y - 5, 50, 4);
    context.fillStyle = "#172a35";
    context.fillRect(x - 18, y + 5, 36, 28);
    context.save();
    context.shadowColor = glowing ? "#ff9c54" : "#ffd08b";
    context.shadowBlur = 20 * heat;
    context.fillStyle = glowing ? `rgba(255, 139, 66, ${0.72 * heat})` : "rgba(255, 191, 117, 0.5)";
    context.fillRect(x - 12, y + 13, 24, 20);
    context.restore();
    context.fillStyle = "#293943";
    context.fillRect(x - 7, y + 17, 14, 16);
    const corePulse = zone.core.warning ? 0.75 + (Math.sin(time * 11) + 1) * 0.12 : 0.8;
    context.save();
    context.shadowColor = zone.core.warning ? "#ff514b" : "#8de9ff";
    context.shadowBlur = zone.core.warning ? 16 * corePulse : 7;
    context.fillStyle = zone.core.warning ? "#ff554e" : "#9de8ef";
    context.beginPath();
    context.moveTo(x, y + 18);
    context.lineTo(x + 5, y + 24);
    context.lineTo(x, y + 30);
    context.lineTo(x - 5, y + 24);
    context.closePath();
    context.fill();
    context.restore();
    context.fillStyle = "#d3d9d0";
    context.fillRect(x - 39, y + 34, 78, 5);

    context.fillStyle = "#3e5058";
    context.fillRect(x + 23, y - 63, 13, 42);
    context.fillStyle = "#d9e5e1";
    context.fillRect(x + 20, y - 66, 19, 5);
    for (let puff = 0; puff < 3; puff += 1) {
      const drift = (time * 13 + puff * 17) % 38;
      context.fillStyle = `rgba(238, 244, 239, ${0.16 - puff * 0.035})`;
      context.beginPath();
      context.arc(x + 29 + drift * 0.28, y - 72 - drift, 5 + puff * 2 + drift * 0.08, 0, Math.PI * 2);
      context.fill();
    }

    context.fillStyle = "#364953";
    context.fillRect(x - 51, y + 42, 102, 9);
    context.fillStyle = "#e4ece6";
    context.fillRect(x - 51, y + 40, 102, 3);
    context.fillStyle = "#263a44";
    context.fillRect(x - 47, y + 35, 94, 10);
    context.fillStyle = "#93a9a7";
    context.fillRect(x - 47, y + 35, 94, 2);
    context.fillStyle = "rgba(201, 219, 213, 0.48)";
    const beltOffset = ((time * 26 * conveyor.direction) % 14 + 14) % 14;
    for (let mark = -1; mark < 8; mark += 1) {
      const beltX = x - 44 + mark * 14 + beltOffset;
      if (beltX <= x + 43) context.fillRect(beltX, y + 39, 7, 2);
    }
    conveyor.cargoPositions.forEach((position, index) => {
      const cargoX = x - 47 + position;
      context.fillStyle = index === 1 ? "#d9c18a" : "#b9c9bd";
      context.fillRect(cargoX - 4, y + 28, 8, 7);
      context.fillStyle = "rgba(36, 54, 60, 0.72)";
      context.fillRect(cargoX - 2, y + 30, 4, 2);
    });
    context.fillStyle = "#dbe8df";
    context.beginPath();
    if (conveyor.direction > 0) {
      context.moveTo(x + 33, y + 36);
      context.lineTo(x + 42, y + 40);
      context.lineTo(x + 33, y + 44);
    } else {
      context.moveTo(x - 33, y + 36);
      context.lineTo(x - 42, y + 40);
      context.lineTo(x - 33, y + 44);
    }
    context.closePath();
    context.fill();
    context.fillStyle = "#d7e2df";
    context.font = "9px 'DM Mono', monospace";
    context.textAlign = "center";
    context.fillText(zone.label, x, y + 65);
    context.fillStyle = zone.core.warning ? "#ff766a" : "#91a7a7";
    context.font = "6px 'DM Mono', monospace";
    context.fillText(
      `CORE ${Math.round(zone.core.temperature)}° · SAFE ${zone.safeLimit}°`,
      x,
      y + 76
    );
    context.fillText(
      `TOL ${zone.core.temperatureTolerance}° · MELT ${zone.core.meltingThreshold}°`,
      x,
      y + 85
    );
  }

  function drawCabin(x, time, scale, color) {
    const sway = Math.sin(time * 1.1 + x) * 2;
    const y = cableY(x) + 32 + sway;
    context.save();
    context.translate(x, y);
    context.rotate(state.swayAngle * Math.PI / 180 * 0.42);
    context.scale(scale, scale);
    context.strokeStyle = "#344957";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, -25);
    context.lineTo(0, -12);
    context.stroke();
    context.fillStyle = "#304552";
    context.beginPath();
    context.roundRect(-22, -13, 44, 29, 7);
    context.fill();
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(-17, -9, 34, 21, 5);
    context.fill();
    context.fillStyle = "#526d79";
    context.beginPath();
    context.roundRect(-12, -6, 24, 14, 4);
    context.fill();
    context.fillStyle = "rgba(248, 239, 212, 0.88)";
    context.fillRect(-2, -3, 4, 11);
    context.restore();
  }

  function drawCliffs(time) {
    const rock = context.createLinearGradient(0, 420, 0, HEIGHT);
    rock.addColorStop(0, "#516471");
    rock.addColorStop(0.35, "#344650");
    rock.addColorStop(1, "#1c2a33");
    context.fillStyle = rock;
    context.beginPath();
    context.moveTo(0, 446);
    context.lineTo(75, 421);
    context.lineTo(142, 450);
    context.lineTo(207, 437);
    context.lineTo(265, 481);
    context.lineTo(320, 496);
    context.lineTo(382, HEIGHT);
    context.lineTo(0, HEIGHT);
    context.closePath();
    context.fill();
    context.fillStyle = "#657b80";
    context.beginPath();
    context.moveTo(0, 446);
    context.lineTo(75, 421);
    context.lineTo(142, 450);
    context.lineTo(207, 437);
    context.lineTo(265, 481);
    context.lineTo(205, 467);
    context.lineTo(142, 476);
    context.lineTo(78, 450);
    context.closePath();
    context.fill();
    context.fillStyle = "#283b45";
    context.beginPath();
    context.moveTo(WIDTH, 442);
    context.lineTo(880, 419);
    context.lineTo(817, 452);
    context.lineTo(748, 432);
    context.lineTo(687, 471);
    context.lineTo(626, 494);
    context.lineTo(574, HEIGHT);
    context.lineTo(WIDTH, HEIGHT);
    context.closePath();
    context.fill();
    context.fillStyle = "#607579";
    context.beginPath();
    context.moveTo(WIDTH, 442);
    context.lineTo(880, 419);
    context.lineTo(817, 452);
    context.lineTo(748, 432);
    context.lineTo(687, 471);
    context.lineTo(750, 456);
    context.lineTo(817, 474);
    context.lineTo(883, 449);
    context.closePath();
    context.fill();

    context.strokeStyle = "rgba(197, 217, 213, 0.28)";
    context.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const x = (i * 149 + 27) % WIDTH;
      const y = 475 + (i % 3) * 29;
      const drift = Math.sin(time * 0.4 + i) * 7;
      context.beginPath();
      context.moveTo(x + drift, y);
      context.lineTo(x + 18 + drift, y - 9);
      context.lineTo(x + 33 + drift, y - 6);
      context.stroke();
    }
    const canyonGlow = context.createRadialGradient(WIDTH / 2, 570, 12, WIDTH / 2, 570, 230);
    canyonGlow.addColorStop(0, "rgba(230, 137, 83, 0.17)");
    canyonGlow.addColorStop(1, "rgba(230, 137, 83, 0)");
    context.fillStyle = canyonGlow;
    context.fillRect(280, 430, 400, 170);
  }

  function drawSnowfall(time) {
    for (let i = 0; i < 42; i += 1) {
      const seed = i * 83.7;
      const x = (seed * 1.73 + Math.sin(time * 0.18 + i) * 15) % WIDTH;
      const y = (seed + time * (14 + i % 11)) % (HEIGHT + 24) - 12;
      const radius = 0.7 + (i % 3) * 0.45;
      context.fillStyle = `rgba(246, 251, 250, ${0.3 + (i % 5) * 0.08})`;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawFrost(time) {
    state.frost.forEach((item) => {
      const bob = Math.sin(time * 2.2 + item.phase) * 5;
      const x = item.x;
      const y = item.y + bob;
      context.save();
      context.shadowColor = "#8de9ff";
      context.shadowBlur = 18;
      context.fillStyle = "#a9f1fb";
      context.beginPath();
      context.moveTo(x, y - 12);
      context.lineTo(x + 9, y);
      context.lineTo(x, y + 12);
      context.lineTo(x - 9, y);
      context.closePath();
      context.fill();
      context.restore();
      context.strokeStyle = "rgba(236, 255, 255, 0.85)";
      context.lineWidth = 1;
      context.stroke();
    });
  }

  function drawGondola() {
    const { x, y } = state.gondola;
    const cable = cableY(x);
    context.strokeStyle = "#344957";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x, cable);
    context.lineTo(x, y - 25);
    context.stroke();
    context.fillStyle = "#1d283b";
    context.beginPath();
    context.roundRect(x - 39, y - 25, 78, 51, 10);
    context.fill();
    context.fillStyle = "#d1e2df";
    context.beginPath();
    context.roundRect(x - 33, y - 19, 66, 38, 7);
    context.fill();
    context.fillStyle = "#344f5b";
    context.beginPath();
    context.roundRect(x - 28, y - 15, 56, 31, 5);
    context.fill();
    drawOperator(x, y);
    context.strokeStyle = "#203744";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x - 31, y + 20);
    context.lineTo(x + 31, y + 20);
    context.stroke();
    context.fillStyle = "#e5aa70";
    context.beginPath();
    context.arc(x - 24, y + 20, 2, 0, Math.PI * 2);
    context.arc(x + 24, y + 20, 2, 0, Math.PI * 2);
    context.fill();
  }

  function drawOperator(x, y) {
    const { animation, animationTime, facing } = state.gondola;
    const stride = animation === "walking" ? Math.sin(animationTime * 12) : 0;
    const breathe = animation === "idle" ? Math.sin(animationTime * 2.5) * 1.2 : 0;
    const bob = Math.abs(stride) * 0.7 + breathe;
    const headY = y - 8 - bob;

    context.save();
    context.translate(x, 0);
    context.scale(facing, 1);
    context.fillStyle = "#273e4a";
    context.beginPath();
    context.roundRect(-8, y - 4 - bob, 16, 20, 5);
    context.fill();
    context.fillStyle = "#e4865e";
    context.fillRect(-8, y + 1 - bob, 16, 4);

    context.strokeStyle = "#d7e6df";
    context.lineWidth = 3;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(-5, y + 13 - bob);
    context.lineTo(-6 + stride * 3, y + 18);
    context.moveTo(5, y + 13 - bob);
    context.lineTo(6 - stride * 3, y + 18);
    context.stroke();

    if (animation === "interacting") {
      context.strokeStyle = "#e7b66f";
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(7, y + 1 - bob);
      context.lineTo(13, y - 8 - bob);
      context.lineTo(19, y - 11 - bob);
      context.stroke();
      context.fillStyle = "#ffe4a0";
      context.fillRect(17, y - 15 - bob, 5, 9);
      context.fillStyle = "rgba(255, 213, 132, 0.72)";
      context.beginPath();
      context.arc(20, y - 12 - bob, 9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#ffe4a0";
      context.fillRect(18, y - 14 - bob, 4, 5);
    } else {
      context.strokeStyle = "#d7e6df";
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(-7, y + 1 - bob);
      context.lineTo(-11 - stride * 2, y + 8 - bob);
      context.moveTo(7, y + 1 - bob);
      context.lineTo(11 + stride * 2, y + 8 - bob);
      context.stroke();
    }

    context.fillStyle = "#e5b68f";
    context.beginPath();
    context.arc(0, headY, 6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#e8ad61";
    context.beginPath();
    context.arc(0, headY - 2, 7, Math.PI, Math.PI * 2);
    context.lineTo(7, headY + 1);
    context.lineTo(-7, headY + 1);
    context.closePath();
    context.fill();
    context.fillStyle = "#a9f1fb";
    context.fillRect(1, headY - 1, 4, 2);
    context.restore();
  }

  function drawDetailedStatusHud() {
    if (state.screen === "title") return;
    const panelX = 24;
    const panelY = 502;
    const panelWidth = 912;
    const remaining = Math.max(0, state.level.survivalDuration - state.elapsed);
    const swayStatus = state.level.crosswindEnabled
      ? `GONDOLA SWAY ${Math.abs(state.swayAngle).toFixed(1)}°`
      : "GONDOLA SWAY CALM";

    context.fillStyle = "rgba(13, 18, 33, 0.82)";
    context.beginPath();
    context.roundRect(panelX, panelY, panelWidth, 78, 9);
    context.fill();
    context.strokeStyle = "rgba(169, 241, 251, 0.16)";
    context.lineWidth = 1;
    context.stroke();

    context.fillStyle = "#d1d6e0";
    context.textAlign = "left";
    context.font = "9px 'DM Mono', monospace";
    context.fillText(
      `ZONE TELEMETRY · ${Math.ceil(remaining)}s REMAINING · ${swayStatus}`,
      panelX + 14,
      panelY + 16
    );

    const progress = Math.min(1, state.elapsed / state.level.survivalDuration);
    context.fillStyle = "rgba(236, 227, 214, 0.16)";
    context.beginPath();
    context.roundRect(panelX + 620, panelY + 10, 278, 5, 3);
    context.fill();
    context.fillStyle = "#a9f1fb";
    context.beginPath();
    context.roundRect(panelX + 620, panelY + 10, 278 * progress, 5, 3);
    context.fill();

    const zoneCount = state.kilnZones.length;
    const cardGap = 8;
    const cardWidth = (panelWidth - 28 - cardGap * (zoneCount - 1)) / zoneCount;
    state.kilnZones.forEach((zone, index) => {
      const cardX = panelX + 14 + index * (cardWidth + cardGap);
      const pyrometer = state.pyrometers.find((node) => node.zoneIndex === index);
      const targetFilament = filamentTypes.find((filament) => filament.id === zone.targetFilament);
      const selectedFilament = pyrometer
        ? filamentTypes.find((filament) => filament.id === pyrometer.filament)
        : null;

      context.fillStyle = "rgba(31, 43, 61, 0.82)";
      context.beginPath();
      context.roundRect(cardX, panelY + 23, cardWidth, 44, 6);
      context.fill();

      context.fillStyle = "#d8dfeb";
      context.font = "8px 'DM Mono', monospace";
      context.textAlign = "left";
      context.fillText(
        `${pyrometer ? pyrometer.id : "NODE"} · ${zone.label}`,
        cardX + 8,
        panelY + 36
      );
      context.fillStyle = targetFilament ? targetFilament.color : "#91a7a7";
      context.fillText(
        `TARGET ${zone.targetFilament.toUpperCase()} · ${Math.round(zone.temperature)}°C`,
        cardX + 8,
        panelY + 49
      );
      context.fillStyle = selectedFilament ? selectedFilament.color : "#91a7a7";
      context.fillText(
        `SELECT ${pyrometer ? pyrometer.filament.toUpperCase() : "-"}`,
        cardX + 8,
        panelY + 62
      );
      context.fillStyle = isZoneSafe(zone) ? "#8ce3ed" : "#ff8175";
      context.textAlign = "right";
      context.fillText(
        isZoneSafe(zone) ? "CORE SAFE" : "CORE WARN",
        cardX + cardWidth - 7,
        panelY + 62
      );
      context.textAlign = "left";
    });
  }

  function drawWindIndicator(time) {
    if (!state.level.crosswindEnabled) {
      context.fillStyle = "rgba(13, 18, 33, 0.68)";
      context.beginPath();
      context.roundRect(786, 100, 150, 34, 7);
      context.fill();
      context.fillStyle = "#91a7a7";
      context.textAlign = "center";
      context.font = "9px 'DM Mono', monospace";
      context.fillText("WIND OFF · SWAY CALM", 861, 121);
      context.textAlign = "left";
      return;
    }
    const strength = Math.round(state.windStrength);
    const direction = state.crosswind >= 0 ? "E" : "W";
    const swayStatus = Math.abs(state.swayAngle) >= 5 ? "ACTIVE" : "LIGHT";
    context.fillStyle = "rgba(13, 18, 33, 0.68)";
    context.beginPath();
    context.roundRect(786, 100, 150, 34, 7);
    context.fill();
    context.strokeStyle = "rgba(169, 241, 251, 0.28)";
    context.stroke();
    context.fillStyle = strength > 75 ? "#ff8175" : "#a9f1fb";
    context.textAlign = "center";
    context.font = "9px 'DM Mono', monospace";
    context.fillText(
      `WIND ${direction} ${strength} · SWAY ${swayStatus} ${state.swayAngle.toFixed(1)}°`,
      861,
      121
    );
    context.textAlign = "left";
  }

  function drawHud() {
    context.fillStyle = "rgba(13, 18, 33, 0.68)";
    context.beginPath();
    context.roundRect(24, 22, 227, 94, 9);
    context.fill();
    context.fillStyle = "#d1d6e0";
    context.textAlign = "left";
    context.font = "10px 'DM Mono', monospace";
    context.fillText(`LEVEL ${state.level.number} · HOTTEST ZONE`, 40, 44);

    context.fillStyle = "rgba(236, 227, 214, 0.16)";
    context.beginPath();
    context.roundRect(40, 55, 142, 7, 4);
    context.fill();
    const heatColor = state.heat > 72 ? "#ff795e" : state.heat > 48 ? "#ffb36a" : "#8ce3ed";
    context.fillStyle = heatColor;
    context.beginPath();
    context.roundRect(40, 55, 142 * state.heat / 100, 7, 4);
    context.fill();
    context.fillStyle = "#f3eee6";
    context.font = "500 15px 'DM Mono', monospace";
    context.fillText(`${Math.round(state.heat)}°`, 194, 64);
    context.fillStyle = "#d1d6e0";
    context.font = "9px 'DM Mono', monospace";
    context.fillText(`SCORE ${String(state.score).padStart(6, "0")}`, 40, 76);
    const selectedNode = state.pyrometers[state.selectedPyrometerIndex] || state.pyrometers[0];
    if (selectedNode) {
      const selectedFilament = filamentTypes.find((filament) => filament.id === selectedNode.filament);
      context.fillStyle = selectedFilament ? selectedFilament.color : "#91a7a7";
      context.fillText(
        `SELECT ${selectedNode.id} · ${selectedNode.filament.toUpperCase()}`,
        40,
        91
      );
    }
    const stageProgress = Math.min(1, state.elapsed / state.level.survivalDuration);
    context.fillStyle = "rgba(236, 227, 214, 0.16)";
    context.beginPath();
    context.roundRect(40, 101, 142, 5, 3);
    context.fill();
    context.fillStyle = "#a9f1fb";
    context.beginPath();
    context.roundRect(40, 101, 142 * stageProgress, 5, 3);
    context.fill();

    const centerHudX = 270;
    context.fillStyle = "rgba(13, 18, 33, 0.72)";
    context.beginPath();
    context.roundRect(centerHudX, 22, 420, 70, 9);
    context.fill();
    context.fillStyle = "#d1d6e0";
    context.textAlign = "left";
    context.font = "10px 'DM Mono', monospace";
    context.fillText(`SCORE ${String(state.score).padStart(6, "0")}`, centerHudX + 14, 44);
    context.textAlign = "right";
    context.fillStyle = "#f3eee6";
    context.fillText(
      `ZONES ${state.kilnZones.filter((zone) => zone.regulatedOnce).length}/${state.kilnZones.length}`,
      centerHudX + 406,
      44
    );
    context.textAlign = "left";
    context.font = "9px 'DM Mono', monospace";
    state.kilnZones.forEach((zone, index) => {
      const zoneLeft = state.level.number === 2
        ? centerHudX + 14 + (index % 2) * 202
        : centerHudX + 14 + index * 202;
      const zoneY = state.level.number === 2 && index >= 2 ? 72 : 62;
      context.fillStyle = "#c5d5d0";
      const targetName = filamentTypes.find((filament) => filament.id === zone.targetFilament);
      context.fillText(
        `${zone.label} · ${Math.round(zone.temperature)}° · ${targetName ? targetName.label : "?"}`,
        zoneLeft,
        zoneY
      );
      context.textAlign = "right";
      context.fillStyle = isZoneSafe(zone) ? "#8ce3ed" : "#ff8175";
      context.fillText(isZoneSafe(zone) ? "CORE SAFE" : "CORE WARNING", zoneLeft + 188, zoneY);
      context.textAlign = "left";
    });
    const beltDirection = (conveyor, index) => {
      const towardCenter = index === 0
        ? conveyor.direction > 0
        : conveyor.direction < 0;
      return `${index === 0 ? "L" : "R"} ${towardCenter ? "IN" : "OUT"} ${conveyor.direction > 0 ? "→" : "←"}`;
    };
    context.fillStyle = "#a9f1fb";
    context.textAlign = "center";
    context.font = "9px 'DM Mono', monospace";
    const beltStatus = state.conveyors.map((conveyor, index) =>
      `B${index + 1}:${conveyor.direction > 0 ? "→" : "←"}`
    ).join(" ");
    context.fillText(
      `SURVIVE ${Math.ceil(Math.max(0, state.level.survivalDuration - state.elapsed))}s · ${beltStatus} · CYCLE ${state.reversalCycle}`,
      centerHudX + 210,
      81
    );

    const rightHudX = WIDTH - 208;
    context.fillStyle = "rgba(13, 18, 33, 0.68)";
    context.beginPath();
    context.roundRect(rightHudX, 22, 184, 70, 9);
    context.fill();
    context.fillStyle = "#d1d6e0";
    context.font = "10px 'DM Mono', monospace";
    context.fillText("ACTIVATIONS", rightHudX + 14, 44);
    context.fillStyle = "#f3eee6";
    context.font = "500 17px 'DM Mono', monospace";
    context.fillText(String(state.activationCount).padStart(2, "0"), rightHudX + 14, 67);
    context.fillStyle = "#91a7a7";
    context.font = "7px 'DM Mono', monospace";
    context.fillText(
      `NODES ${state.pyrometers.filter((node) => node.activated).length}/${state.pyrometers.length}`,
      rightHudX + 14,
      77
    );
    context.strokeStyle = "rgba(177, 190, 221, 0.2)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(rightHudX + 100, 34);
    context.lineTo(rightHudX + 100, 80);
    context.stroke();
    context.fillStyle = "#d1d6e0";
    context.font = "10px 'DM Mono', monospace";
    context.fillText("FROST", rightHudX + 114, 44);
    context.fillStyle = "#a9f1fb";
    context.font = "500 17px 'DM Mono', monospace";
    context.fillText(String(state.frostCollected).padStart(2, "0"), rightHudX + 114, 67);
    context.textAlign = "left";
  }

  function drawConveyorEvent(time) {
    if (state.screen !== "playing" || state.conveyorEventTimer <= 0) return;
    const opacity = 0.78 + (Math.sin(time * 10) + 1) * 0.1;
    const beltLabels = state.reversalGroups.map((index) => `B${index + 1}`).join(" + ");
    context.fillStyle = `rgba(59, 43, 26, ${opacity})`;
    context.beginPath();
    context.roundRect(340, 148, 280, 28, 7);
    context.fill();
    context.strokeStyle = `rgba(255, 190, 103, ${opacity})`;
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = "#ffd08b";
    context.textAlign = "center";
    context.font = "500 10px 'DM Mono', monospace";
    context.fillText(
      `CYCLE ${state.reversalCycle} · ${beltLabels || "BELTS"} REVERSED`,
      WIDTH / 2,
      166
    );
    context.textAlign = "left";
  }

  function drawLevelGuide() {
    if (state.screen !== "playing") return;
    const remainingZone = state.kilnZones.find((zone) => !zone.regulatedOnce);
    const advancedPrefix = state.level.number === 2
      ? "SUMMIT · "
      : "";
    const message = !remainingZone
      ? `${advancedPrefix}CHALLENGE COMPLETE · All ${state.kilnZones.length} kilns regulated. Keep every core safe.`
      : state.kilnZones.some((zone) => zone.regulatedOnce)
        ? `${advancedPrefix}ZONE REGULATED · Match ${remainingZone.label} to complete Level ${state.level.number}.`
        : `${advancedPrefix}MATCH ALL TARGETS · Regulate ${state.kilnZones.length} nodes; manage belts and wind.`;
    context.fillStyle = "rgba(25, 43, 48, 0.88)";
    context.beginPath();
    context.roundRect(258, 148, 444, 28, 7);
    context.fill();
    context.strokeStyle = "rgba(168, 210, 192, 0.56)";
    context.lineWidth = 1;
    context.stroke();
    context.fillStyle = "#d4e9dc";
    context.textAlign = "center";
    context.font = "9px 'DM Mono', monospace";
    context.fillText(message, WIDTH / 2, 166);
    context.textAlign = "left";
  }

  function drawCoreWarning(time) {
    if (state.screen === "title") return;
    const warningZones = state.kilnZones.filter((zone) => zone.core.warning);
    if (warningZones.length === 0) return;

    const opacity = 0.78 + (Math.sin(time * 9) + 1) * 0.1;
    const names = warningZones.map((zone) => zone.label).join(" + ");
    context.fillStyle = `rgba(62, 20, 29, ${opacity})`;
    context.beginPath();
    context.roundRect(302, 105, 356, 34, 8);
    context.fill();
    context.strokeStyle = `rgba(255, 104, 91, ${opacity})`;
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = "#ff8175";
    context.textAlign = "center";
    context.font = "500 11px 'DM Mono', monospace";
    context.fillText(`CORE WARNING · ${names}`, WIDTH / 2, 127);
    context.textAlign = "left";
  }

  function showMainMenu() {
    if (tutorialDialog.open) tutorialDialog.close();
    if (resultDialog.open) resultDialog.close();
    state.level = levelOne;
    resetGame();
    state.screen = "title";
    mainMenu.hidden = false;
    pauseMenu.hidden = true;
  }

  function setPaused(paused) {
    if (paused) {
      state.screen = "paused";
      keys.clear();
      pointer.active = false;
      pauseMenu.hidden = false;
    } else if (state.screen === "paused") {
      state.screen = "playing";
      pauseMenu.hidden = true;
    }
  }

  function renderTutorialStep() {
    const step = tutorialSteps[tutorialStep];
    tutorialStepCount.textContent = `STEP ${tutorialStep + 1} OF ${tutorialSteps.length}`;
    tutorialProgress.value = tutorialStep + 1;
    tutorialTitle.textContent = step.title;
    tutorialDescription.textContent = step.description;
    tutorialControlList.replaceChildren(...step.controls.map((control) => {
      const item = document.createElement("li");
      const keysLabel = document.createElement("kbd");
      const action = document.createElement("span");
      keysLabel.textContent = control.keys;
      action.textContent = control.text;
      item.append(keysLabel, action);
      return item;
    }));
    tutorialBack.disabled = tutorialStep === 0;
    tutorialNext.hidden = tutorialStep === tutorialSteps.length - 1;
    tutorialFinish.hidden = tutorialStep !== tutorialSteps.length - 1;
  }

  function openTutorial() {
    tutorialReturnScreen = state.screen;
    if (state.screen === "playing") state.screen = "paused";
    tutorialStep = 0;
    renderTutorialStep();
    tutorialDialog.showModal();
  }

  function drawOverlay(title, lines, accent) {
    context.fillStyle = "rgba(10, 14, 27, 0.56)";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    context.fillStyle = "rgba(17, 23, 41, 0.92)";
    context.beginPath();
    context.roundRect(250, 168, 460, 254, 15);
    context.fill();
    context.strokeStyle = "rgba(219, 194, 171, 0.21)";
    context.lineWidth = 1;
    context.stroke();
    context.textAlign = "center";
    context.fillStyle = accent;
    context.font = "10px 'DM Mono', monospace";
    context.fillText("ALPINE OBSERVATORY · FLIGHT 01", WIDTH / 2, 210);
    context.fillStyle = "#f6f0e7";
    context.font = "600 34px 'Space Grotesk', sans-serif";
    context.fillText(title, WIDTH / 2, 256);
    context.fillStyle = "#b9bfd0";
    context.font = "14px 'Space Grotesk', sans-serif";
    lines.forEach((line, index) => {
      context.fillText(line, WIDTH / 2, 293 + index * 23);
    });
    context.fillStyle = accent;
    context.font = "500 11px 'DM Mono', monospace";
    context.fillText(
      state.screen === "paused" ? "PRESS P TO RESUME" : "PRESS ENTER OR CLICK TO CONTINUE",
      WIDTH / 2,
      390
    );
    context.textAlign = "left";
  }

  function render(time) {
    context.clearRect(0, 0, WIDTH, HEIGHT);
    drawBackground(time);
    drawFrost(time);
    drawGondola();

    if (state.screen !== "title") {
      drawHud();
      drawDetailedStatusHud();
    }
    drawWindIndicator(time);
    drawCoreWarning(time);
    drawConveyorEvent(time);
    drawLevelGuide();
    if (state.screen === "title") {
      drawOverlay("Gondola Pyrometer", [
        "Regulate both kilns; protect every core for 60 seconds.",
        "Use arrows or WASD to move. Collect frost to cool the cabin.",
        "Match the kiln target with its filament.",
        "Get near a sheave; select 1–4, then press E."
      ], "#ffc078");
    } else if (state.screen === "paused") {
      drawOverlay("Flight paused", ["Your gondola is holding position."], "#a9f1fb");
    } else if (state.screen === "gameover") {
      drawOverlay(state.failedZone ? "Core melted" : "Objective incomplete", [
        state.failureReason,
        `Score: ${state.score} · Frost collected: ${state.frostCollected}`
      ], "#ff9072");
    } else if (state.screen === "won") {
      drawOverlay(`Level ${state.level.number} complete`, [
        `${state.kilnZones.length} kiln zones regulated; every fragile core is safe.`,
        `Final score: ${state.score}`
      ], "#8ce3ed");
    }
  }

  function frame(timestamp) {
    const delta = state.lastFrame ? Math.min((timestamp - state.lastFrame) / 1000, 0.05) : 0;
    state.lastFrame = timestamp;
    update(delta, timestamp / 1000);
    render(timestamp / 1000);
    requestAnimationFrame(frame);
  }

  document.getElementById("tutorial-open").addEventListener("click", openTutorial);
  document.getElementById("menu-play").addEventListener("click", () => resetGame());
  document.getElementById("menu-instructions").addEventListener("click", () => {
    mainMenu.hidden = true;
    openTutorial();
  });
  document.getElementById("menu-exit").addEventListener("click", () => {
    document.body.classList.add("game-exited");
    mainMenu.innerHTML = `
      <p class="arcade-menu-eyebrow">ALPINE OBSERVATORY</p>
      <h2>Session Closed</h2>
      <button class="arcade-menu-button primary" id="exit-return" type="button">Return to Menu</button>
    `;
    document.getElementById("exit-return").addEventListener("click", () => location.reload());
  });
  document.getElementById("pause-resume").addEventListener("click", () => setPaused(false));
  document.getElementById("pause-restart").addEventListener("click", () => resetGame());
  document.getElementById("pause-main-menu").addEventListener("click", () => showMainMenu());
  document.getElementById("tutorial-close").addEventListener("click", () => tutorialDialog.close());
  tutorialBack.addEventListener("click", () => {
    if (tutorialStep > 0) {
      tutorialStep -= 1;
      renderTutorialStep();
    }
  });
  tutorialNext.addEventListener("click", () => {
    if (tutorialStep < tutorialSteps.length - 1) {
      tutorialStep += 1;
      renderTutorialStep();
    }
  });
  tutorialFinish.addEventListener("click", () => tutorialDialog.close());
  tutorialDialog.addEventListener("close", () => {
    if (tutorialReturnScreen === "playing" && state.screen === "paused") {
      state.screen = "playing";
    } else if (tutorialReturnScreen === "title") {
      mainMenu.hidden = false;
    }
  });
  resultDialog.addEventListener("cancel", (event) => event.preventDefault());
  resultRetry.addEventListener("click", () => {
    resultRetry.textContent = `Retry Level ${state.level.number}`;
    resultDialog.close();
    resetGame();
  });
  resultLevelTwo.addEventListener("click", () => {
    state.level = levelTwo;
    resultDialog.close();
    resetGame();
  });
  resultBack.addEventListener("click", showRunResult);

  function setPointer(event) {
    const bounds = canvas.getBoundingClientRect();
    pointer.x = (event.clientX - bounds.left) * WIDTH / bounds.width;
    pointer.y = (event.clientY - bounds.top) * HEIGHT / bounds.height;
  }

  function canvasPoint(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * WIDTH / bounds.width,
      y: (event.clientY - bounds.top) * HEIGHT / bounds.height
    };
  }

  function pyrometerAt(point) {
    return state.pyrometers.find((pyrometer, index) =>
      Math.abs(point.x - getPyrometerSwayX(pyrometer, index)) <= 64 &&
      point.y >= 403 && point.y <= 491
    );
  }

  function filamentButtonAt(pyrometer, point) {
    if (Math.abs(point.y - 466) > 11) return -1;
    const pyrometerIndex = state.pyrometers.indexOf(pyrometer);
    const swayX = getPyrometerSwayX(pyrometer, pyrometerIndex);
    const index = Math.round((point.x - (swayX - 36)) / 24);
    if (index < 0 || index >= filamentTypes.length) return -1;
    return Math.abs(point.x - (swayX - 36 + index * 24)) <= 10 ? index : -1;
  }

  function cyclePyrometer(direction) {
    if (state.pyrometers.length === 0) return;
    state.selectedPyrometerIndex = (state.selectedPyrometerIndex + direction +
      state.pyrometers.length) % state.pyrometers.length;
    const pyrometer = state.pyrometers[state.selectedPyrometerIndex];
    const stationX = getPyrometerSwayX(
      pyrometer,
      state.selectedPyrometerIndex
    );
    pointer.x = stationX;
    pointer.y = 446;
    pointer.active = true;
    pyrometer.feedback = "NODE SELECTED";
    pyrometer.feedbackTimer = 1.2;
    state.gondola.interactionTimer = 0.42;
  }

  window.addEventListener("keydown", (event) => {
    if (tutorialDialog.open || resultDialog.open) return;
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", "arrowdown", " ", "enter"].includes(key)) {
      event.preventDefault();
    }
    if (state.screen === "playing" && ["tab", "[", "]"].includes(key)) event.preventDefault();
    keys.add(key);

    if (key === "tab" || key === "[" || key === "]") {
      if (state.screen === "playing" && !event.repeat) {
        cyclePyrometer(key === "[" ? -1 : 1);
      }
    } else if (key === "p" || key === "escape") {
      if (state.screen === "playing") setPaused(true);
      else if (state.screen === "paused") setPaused(false);
    } else if (key === "e" && !event.repeat && state.screen === "playing" &&
      state.gondola.interactionCooldown <= 0) {
      const pyrometer = state.pyrometers[state.selectedPyrometerIndex] ||
        nearestPyrometer();
      const pyrometerIndex = state.pyrometers.indexOf(pyrometer);
      if (Math.abs(getPyrometerSwayX(pyrometer, pyrometerIndex) - state.gondola.x) <= 140 &&
        Math.abs(446 - state.gondola.y) <= 130) {
        calibratePyrometer(pyrometer);
      } else {
        pyrometer.feedback = "MOVE CLOSER";
        pyrometer.feedbackTimer = 1;
      }
    } else if (/^[1-4]$/.test(key) && state.screen === "playing") {
      const pyrometer = state.pyrometers[state.selectedPyrometerIndex] ||
        state.pyrometers[0];
      selectFilament(pyrometer, Number(key) - 1);
    } else if ((key === "enter" || key === " ") &&
      (state.screen === "title" || state.screen === "gameover")) {
      resetGame();
    }
  });

  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointermove", (event) => {
    const point = canvasPoint(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.active = !pyrometerAt(point);
  });
  canvas.addEventListener("pointerleave", () => { pointer.active = false; });
  canvas.addEventListener("pointerdown", (event) => {
    const point = canvasPoint(event);
    if (state.screen === "title" || state.screen === "gameover") {
      if (state.screen === "gameover") resetGame();
      return;
    }
    if (state.screen !== "playing") return;

    const pyrometer = pyrometerAt(point);
    if (pyrometer) {
      pointer.active = false;
      state.selectedPyrometerIndex = state.pyrometers.indexOf(pyrometer);
      const filamentIndex = filamentButtonAt(pyrometer, point);
      if (filamentIndex >= 0) selectFilament(pyrometer, filamentIndex);
      else {
        const pyrometerIndex = state.pyrometers.indexOf(pyrometer);
        const stationX = getPyrometerSwayX(pyrometer, pyrometerIndex);
        const distance = Math.abs(stationX - state.gondola.x);
        if (distance <= 140 && Math.abs(446 - state.gondola.y) <= 130 &&
          state.gondola.interactionCooldown <= 0) {
          calibratePyrometer(pyrometer);
        } else {
          state.selectedPyrometerIndex = pyrometerIndex;
          pointer.x = stationX;
          pointer.y = 446;
          pointer.active = true;
          pyrometer.feedback = "MOVING TO NODE";
          pyrometer.feedbackTimer = 1;
        }
      }
      return;
    }

    const clickedZone = state.kilnZones.find((zone) =>
      point.x >= zone.x - 51 && point.x <= zone.x + 51 &&
      point.y >= 235 && point.y <= 313
    );
    if (clickedZone) {
      pointer.x = clickedZone.x;
      pointer.y = 337;
      pointer.active = true;
      clickedZone.feedback = "KILN TARGET";
      clickedZone.feedbackTimer = 1.2;
      state.gondola.interactionTimer = 0.42;
      return;
    }

    setPointer(event);
    pointer.active = true;
  });

  requestAnimationFrame(frame);
})();
