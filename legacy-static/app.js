/*
 * Firefly synchronization simulation.
 *
 * Each firefly cycles through states 0-9 and blinks at 9. When a firefly
 * blinks, every firefly within the influence radius that is currently at
 * state 6 or lower resets to state 0 on its next step. Over time this
 * simple local rule pulls the whole swarm into a shared rhythm.
 */
(function () {
    'use strict';

    var MAX_STATE = 9;
    var RESET_THRESHOLD = 6;      // fireflies at this state or lower are influenced by a blink
    var FIREFLY_RADIUS = 5;
    var BLINK_RADIUS = 20;
    var INFLUENCE_RADIUS = 100;
    var EDGE_PADDING = 20;
    var MOVE_SPEED = 25;          // px per second when movement is enabled
    var TURN_JITTER = 3;          // radians per second of random heading drift
    var DENSITY = 0.0005;         // initial fireflies per square pixel
    var MAX_FRAME_DELTA = 100;    // ms; avoids huge jumps after a background tab

    var canvas = document.getElementById('fireflies');
    var ctx = canvas.getContext('2d');

    var width = 0;
    var height = 0;
    var fireflies = [];
    var tickInterval = 250;       // ms between simulation steps
    var timeSinceTick = 0;
    var lastFrame = null;
    var moving = false;
    var showState = false;

    /* Pre-rendered sprites so we can draw thousands of glows cheaply */
    var dotSprite = makeDotSprite();
    var glowSprite = makeGlowSprite();

    function makeDotSprite() {
        var r = FIREFLY_RADIUS;
        var sprite = document.createElement('canvas');
        sprite.width = sprite.height = r * 2;
        var c = sprite.getContext('2d');
        c.fillStyle = 'rgba(128, 128, 128, 0.5)';
        c.beginPath();
        c.arc(r, r, r, 0, Math.PI * 2);
        c.fill();
        return sprite;
    }

    function makeGlowSprite() {
        var r = BLINK_RADIUS * 2;
        var sprite = document.createElement('canvas');
        sprite.width = sprite.height = r * 2;
        var c = sprite.getContext('2d');
        var gradient = c.createRadialGradient(r, r, 0, r, r, r);
        gradient.addColorStop(0, 'rgba(255, 255, 140, 0.95)');
        gradient.addColorStop(0.25, 'rgba(255, 255, 0, 0.6)');
        gradient.addColorStop(1, 'rgba(255, 255, 0, 0)');
        c.fillStyle = gradient;
        c.beginPath();
        c.arc(r, r, r, 0, Math.PI * 2);
        c.fill();
        return sprite;
    }

    function randomBetween(min, max) {
        return min + Math.random() * (max - min);
    }

    function makeFirefly() {
        return {
            x: randomBetween(EDGE_PADDING, width - EDGE_PADDING),
            y: randomBetween(EDGE_PADDING, height - EDGE_PADDING),
            heading: randomBetween(0, Math.PI * 2),
            state: Math.floor(Math.random() * (MAX_STATE + 1)),
            blinkStart: null
        };
    }

    /* Grow or shrink the swarm in place so existing fireflies keep their rhythm */
    function setFireflyCount(count) {
        while (fireflies.length < count) {
            fireflies.push(makeFirefly());
        }
        fireflies.length = Math.min(fireflies.length, count);
    }

    function resizeCanvas() {
        var oldWidth = width;
        var oldHeight = height;
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        var dpr = window.devicePixelRatio || 1;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        /*
         * Keep existing fireflies (and their sync progress) but scale their
         * positions with the canvas, so shrinking and growing the window are
         * symmetric instead of piling everyone up at the nearest edge.
         */
        var scaleX = oldWidth > 0 ? width / oldWidth : 1;
        var scaleY = oldHeight > 0 ? height / oldHeight : 1;
        fireflies.forEach(function (firefly) {
            firefly.x = Math.min(Math.max(firefly.x * scaleX, EDGE_PADDING), width - EDGE_PADDING);
            firefly.y = Math.min(Math.max(firefly.y * scaleY, EDGE_PADDING), height - EDGE_PADDING);
        });
    }

    /* One simulation step: blinkers reset, influenced neighbours snap to 0, everyone else advances */
    function tick(now) {
        var influenceSq = INFLUENCE_RADIUS * INFLUENCE_RADIUS;
        var blinkers = fireflies.filter(function (firefly) {
            return firefly.state === MAX_STATE;
        });

        fireflies.forEach(function (firefly) {
            if (firefly.state === MAX_STATE) {
                firefly.state = 0;
                return;
            }

            var influenced = false;
            if (firefly.state <= RESET_THRESHOLD) {
                for (var i = 0; i < blinkers.length; i++) {
                    var dx = blinkers[i].x - firefly.x;
                    var dy = blinkers[i].y - firefly.y;
                    if (dx * dx + dy * dy <= influenceSq) {
                        influenced = true;
                        break;
                    }
                }
            }

            firefly.state = influenced ? 0 : firefly.state + 1;
            if (firefly.state === MAX_STATE) {
                firefly.blinkStart = now;
            }
        });
    }

    function moveFireflies(deltaSeconds) {
        fireflies.forEach(function (firefly) {
            firefly.heading += randomBetween(-TURN_JITTER, TURN_JITTER) * deltaSeconds;
            firefly.x += Math.cos(firefly.heading) * MOVE_SPEED * deltaSeconds;
            firefly.y += Math.sin(firefly.heading) * MOVE_SPEED * deltaSeconds;

            /* Bounce off the edges instead of wandering off screen */
            if (firefly.x < EDGE_PADDING || firefly.x > width - EDGE_PADDING) {
                firefly.heading = Math.PI - firefly.heading;
                firefly.x = Math.min(Math.max(firefly.x, EDGE_PADDING), width - EDGE_PADDING);
            }
            if (firefly.y < EDGE_PADDING || firefly.y > height - EDGE_PADDING) {
                firefly.heading = -firefly.heading;
                firefly.y = Math.min(Math.max(firefly.y, EDGE_PADDING), height - EDGE_PADDING);
            }
        });
    }

    function draw(now) {
        ctx.clearRect(0, 0, width, height);

        fireflies.forEach(function (firefly) {
            if (firefly.state === MAX_STATE && firefly.blinkStart !== null) {
                /* Expand for the first half of the step, contract for the second */
                var progress = Math.min((now - firefly.blinkStart) / tickInterval, 1);
                var pulse = progress < 0.5 ? progress * 2 : (1 - progress) * 2;
                var radius = FIREFLY_RADIUS + (BLINK_RADIUS - FIREFLY_RADIUS) * pulse;
                var glowSize = radius * 4;
                ctx.drawImage(glowSprite, firefly.x - glowSize / 2, firefly.y - glowSize / 2, glowSize, glowSize);
            } else {
                ctx.drawImage(dotSprite, firefly.x - FIREFLY_RADIUS, firefly.y - FIREFLY_RADIUS);
            }
        });

        if (showState) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
            ctx.font = '10px sans-serif';
            ctx.textAlign = 'center';
            fireflies.forEach(function (firefly) {
                ctx.fillText(firefly.state, firefly.x, firefly.y - FIREFLY_RADIUS - 3);
            });
        }
    }

    function frame(now) {
        if (lastFrame === null) {
            lastFrame = now;
        }
        var delta = Math.min(now - lastFrame, MAX_FRAME_DELTA);
        lastFrame = now;

        timeSinceTick += delta;
        if (timeSinceTick >= tickInterval) {
            timeSinceTick = 0;
            tick(now);
        }

        if (moving) {
            moveFireflies(delta / 1000);
        }

        draw(now);
        requestAnimationFrame(frame);
    }

    /* --- Settings UI ------------------------------------------------------ */

    var numInput = document.getElementById('inputNumFireflies');
    var numLabel = document.getElementById('numFirefliesLabel');
    var speedInput = document.getElementById('inputSpeed');
    var speedLabel = document.getElementById('speedLabel');
    var showStateInput = document.getElementById('inputShowState');
    var movementButton = document.getElementById('toggleMovement');
    var settingsToggle = document.getElementById('settingsToggle');
    var settingsPanel = document.getElementById('settings');

    numInput.addEventListener('input', function () {
        var count = Number(numInput.value);
        numLabel.textContent = count;
        setFireflyCount(count);
    });

    speedInput.addEventListener('input', function () {
        tickInterval = Number(speedInput.value);
        speedLabel.textContent = tickInterval;
    });

    showStateInput.addEventListener('change', function () {
        showState = showStateInput.checked;
    });

    movementButton.addEventListener('click', function () {
        moving = !moving;
        movementButton.textContent = 'Movement: ' + (moving ? 'on' : 'off');
    });

    settingsToggle.addEventListener('click', function () {
        var isHidden = settingsPanel.hasAttribute('hidden');
        if (isHidden) {
            settingsPanel.removeAttribute('hidden');
        } else {
            settingsPanel.setAttribute('hidden', '');
        }
        settingsToggle.setAttribute('aria-expanded', String(isHidden));
    });

    document.getElementById('reload').addEventListener('click', function () {
        fireflies = [];
        setFireflyCount(Number(numInput.value));
    });

    /* --- Navbar ----------------------------------------------------------- */

    var navbar = document.getElementById('navbar');
    window.addEventListener('scroll', function () {
        navbar.classList.toggle('scrolled', window.scrollY > 50);
    }, { passive: true });

    /* --- Boot ------------------------------------------------------------- */

    var resizeTimer = null;
    window.addEventListener('resize', function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(resizeCanvas, 150);
    });

    resizeCanvas();

    /* Initial swarm size scales with the visible area, within the slider's range */
    var initialCount = Math.min(
        Math.max(Math.round(width * height * DENSITY), Number(numInput.min)),
        Number(numInput.max)
    );
    numInput.value = initialCount;
    numLabel.textContent = initialCount;
    speedInput.value = tickInterval;
    speedLabel.textContent = tickInterval;
    setFireflyCount(initialCount);

    requestAnimationFrame(frame);
})();
