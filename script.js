document.addEventListener('DOMContentLoaded', () => {
    const imageUpload = document.getElementById('imageUpload');
    const uploadButton = document.getElementById('uploadButton');
    const uploadedImage = document.getElementById('uploadedImage');
    const imageCanvas = document.getElementById('imageCanvas');
    const ctx = imageCanvas.getContext('2d', { willReadFrequently: true }); // optimize for read operations

    const sampledColorSwatch = document.getElementById('sampledColorSwatch');
    const rgbValueSpan = document.getElementById('rgbValue');
    const undertoneResultSpan = document.getElementById('undertoneResult');

    const canvasInstructions = document.getElementById('canvasInstructions');
    const clickIndicator = document.getElementById('clickIndicator');

    const resultDisplay = document.querySelector('.result-display');
    const undertoneCompass = document.querySelector('.undertone-compass');
    const compassPointer = document.getElementById('compassPointer');
    const compassSectors = document.querySelectorAll('.compass-sector');

    let currentImage = null; // Store the current image object

    // Attach click listener to the custom upload button
    uploadButton.addEventListener('click', () => {
        imageUpload.click(); // Trigger the hidden file input
    });

    // Handle image upload
    imageUpload.addEventListener('change', (event) => {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            uploadedImage.src = e.target.result;
            uploadedImage.onload = () => {
                currentImage = uploadedImage; // Store the image
                drawImageOnCanvas(currentImage);
                gsap.to(imageCanvas, { opacity: 1, duration: 0.8, ease: "power2.out", onComplete: () => {
                    canvasInstructions.classList.remove('hidden');
                    gsap.fromTo(canvasInstructions, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5 });
                }});
                // Reset results when new image is uploaded
                resetResults();
            };
        };
        reader.readAsDataURL(file);
    });

    // Draw image onto canvas, maintaining aspect ratio
    function drawImageOnCanvas(img) {
        const maxWidth = 800; // Max width for the canvas display
        const maxHeight = 600; // Max height for the canvas display

        let width = img.width;
        let height = img.height;

        // Calculate aspect ratio
        const aspectRatio = width / height;

        // Adjust dimensions to fit within max constraints
        if (width > maxWidth) {
            width = maxWidth;
            height = width / aspectRatio;
        }
        if (height > maxHeight) {
            height = maxHeight;
            width = height * aspectRatio;
        }

        imageCanvas.width = width;
        imageCanvas.height = height;
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
    }

    // Handle canvas click to sample color
    imageCanvas.addEventListener('click', (event) => {
        if (!currentImage) return;

        // Get coordinates relative to canvas
        const rect = imageCanvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;

        // Show click indicator
        gsap.set(clickIndicator, { left: x, top: y, scale: 0.5, opacity: 0 });
        gsap.to(clickIndicator, { scale: 1, opacity: 1, duration: 0.3, ease: "back.out(1.7)" });

        // Get pixel data
        const imageData = ctx.getImageData(x, y, 1, 1).data;
        const r = imageData[0];
        const g = imageData[1];
        const b = imageData[2];

        // Display sampled color and RGB value
        sampledColorSwatch.style.backgroundColor = `rgb(${r},${g},${b})`;
        rgbValueSpan.textContent = `RGB(${r}, ${g}, ${b})`;

        // Classify undertone
        const undertone = classifyUndertone(r, g, b);
        undertoneResultSpan.textContent = undertone;

        // Animate results in
        if (!resultDisplay.classList.contains('visible')) {
            resultDisplay.classList.add('visible');
            undertoneCompass.classList.add('visible');
            compassPointer.classList.add('visible');
        }
        gsap.fromTo(resultDisplay, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" });
        gsap.fromTo(undertoneResultSpan, { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(1.7)" });

        // Animate compass pointer and sectors
        updateCompass(undertone);
    });

    // Resets the result displays
    function resetResults() {
        sampledColorSwatch.style.backgroundColor = '#ccc';
        rgbValueSpan.textContent = 'RGB(---,---,---)';
        undertoneResultSpan.textContent = '---';
        canvasInstructions.classList.add('hidden');
        clickIndicator.classList.remove('visible'); // Hide click indicator

        // Hide and reset result animations
        resultDisplay.classList.remove('visible');
        undertoneCompass.classList.remove('visible');
        compassPointer.classList.remove('visible');

        // Deactivate all compass sectors
        compassSectors.forEach(sector => sector.classList.remove('active'));
    }

    // Updates the compass pointer and highlights the active sector
    function updateCompass(undertone) {
        let rotation = 0; // Default to Neutral (center)
        let targetSector = null;

        compassSectors.forEach(sector => {
            sector.classList.remove('active');
            if (sector.dataset.undertone === undertone) {
                targetSector = sector;
            }
        });

        if (targetSector) {
            targetSector.classList.add('active');
            // Calculate rotation based on sector position
            if (undertone === 'Warm') {
                rotation = -45; // Adjust based on visual layout
            } else if (undertone === 'Cool') {
                rotation = 45; // Adjust based on visual layout
            } else { // Neutral
                rotation = 0;
            }
        }

        gsap.to(compassPointer, { rotation: rotation, duration: 1, ease: "elastic.out(1, 0.5)" });
        gsap.fromTo(targetSector, { scale: 1 }, { scale: 1.05, duration: 0.3, yoyo: true, repeat: 1, ease: "power1.inOut" });
    }

    // --- Color Processing Functions ---

    /**
     * Converts an RGB color value to HSL. Conversion formula
     * adapted from http://en.wikipedia.org/wiki/HSL_color_space.
     * Assumes r, g, and b are contained in the set [0, 255] and
     * returns h, s, and l in the set [0, 360], [0, 100], [0, 100].
     *
     * @param   Number  r       The red color value
     * @param   Number  g       The green color value
     * @param   Number  b       The blue color value
     * @return  Array           The HSL representation
     */
    function rgbToHsl(r, g, b) {
        r /= 255; g /= 255; b /= 255;

        let max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h, s, l = (max + min) / 2;

        if (max === min) {
            h = s = 0; // achromatic
        } else {
            let d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            switch (max) {
                case r: h = (g - b) / d + (g < b ? 6 : 0); break;
                case g: h = (b - r) / d + 2; break;
                case b: h = (r - g) / d + 4; break;
            }
            h /= 6;
        }

        return [h * 360, s * 100, l * 100]; // Return HSL in degrees, percent, percent
    }

    /**
     * Classifies skin undertone (Warm, Cool, Neutral) based on RGB color values.
     * This uses a heuristic approach combining HSL properties and G-B channel differences.
     * Thresholds are empirical and can be fine-tuned.
     *
     * @param   Number  r       Red color value (0-255)
     * @param   Number  g       Green color value (0-255)
     * @param   Number  b       Blue color value (0-255)
     * @return  String          The classified undertone: "Warm", "Cool", or "Neutral"
     */
    function classifyUndertone(r, g, b) {
        // Convert RGB to HSL for better perception-based analysis
        const [h, s, l] = rgbToHsl(r, g, b); // h: 0-360, s: 0-100, l: 0-100

        // Define thresholds (empirical, can be tuned)
        const saturationThreshold = 18; // If saturation is very low, it's often neutral
        const lightnessMinThreshold = 20; // Too dark to discern clearly
        const lightnessMaxThreshold = 85; // Too light to discern clearly

        // For G-B difference analysis (Green vs. Blue balance)
        // A higher G relative to B (positive difference) often indicates warm/yellowish/olive undertones.
        // A higher B relative to G (negative difference) often indicates cool/pinkish/blueish undertones.
        const gMinusB_WarmLeanThreshold = 10;
        const gMinusB_CoolLeanThreshold = -10;

        // For Hue analysis (primary color component)
        const warmHueRangeMin = 30; // Yellow-Orange hues (typical for warm)
        const warmHueRangeMax = 70;

        // Cool hues typically lean towards pink/red/magenta or very subtle blue-ish
        const coolHueRangeMin1 = 330; // Magenta-Red (close to pink)
        const coolHueRangeMax1 = 360;
        const coolHueRangeMin2 = 0;   // Red-Pink
        const coolHueRangeMax2 = 20;

        // --- Step 1: Handle edge cases where undertone is hard to determine ---
        // If the color is very desaturated, or extremely dark/light, it's hard to confidently determine undertone.
        if (s < saturationThreshold || l < lightnessMinThreshold || l > lightnessMaxThreshold) {
            return "Neutral";
        }

        // --- Step 2: Analyze based on G-B difference as a strong indicator ---
        const gMinusB = g - b;

        if (gMinusB > gMinusB_WarmLeanThreshold) {
            // Leaning warm based on G-B. Confirm with Hue.
            if (h >= warmHueRangeMin && h <= warmHueRangeMax) {
                return "Warm";
            }
        } else if (gMinusB < gMinusB_CoolLeanThreshold) {
            // Leaning cool based on G-B. Confirm with Hue.
            if ((h >= coolHueRangeMin1 && h <= coolHueRangeMax1) || (h >= coolHueRangeMin2 && h <= coolHueRangeMax2)) {
                return "Cool";
            }
        }

        // --- Step 3: If not definitively classified by G-B, use Hue as the primary differentiator ---
        // This catches cases where G-B difference isn't extreme but hue is clear.
        if (h >= warmHueRangeMin && h <= warmHueRangeMax) {
            return "Warm";
        }
        if ((h >= coolHueRangeMin1 && h <= coolHueRangeMax1) || (h >= coolHueRangeMin2 && h <= coolHueRangeMax2)) {
            return "Cool";
        }

        // --- Step 4: Default to Neutral if no strong indicators for Warm or Cool ---
        return "Neutral";
    }
});