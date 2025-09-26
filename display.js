// Display View JavaScript - Receives updates from control panel

// Sound functions
function playBeepSound() {
    // Bomb ticking sound - single tick
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        // Lower frequency for ticking sound
        oscillator.frequency.setValueAtTime(1200, audioContext.currentTime);
        oscillator.type = 'sine';
        
        // Quick tick sound
        gainNode.gain.setValueAtTime(0, audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.3, audioContext.currentTime + 0.01);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.1);
    } catch (error) {
        console.log('Could not play beep sound:', error);
    }
}

function playFailSound() {
    try {
        // Create a very audible fail sound
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.setValueAtTime(400, audioContext.currentTime); // 400Hz higher tone
        oscillator.frequency.exponentialRampToValueAtTime(200, audioContext.currentTime + 0.8);
        oscillator.type = 'square'; // Square wave for more attention
        
        gainNode.gain.setValueAtTime(0.8, audioContext.currentTime); // Very high volume
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 1.2);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 1.2); // Longer duration
    } catch (error) {
        console.log('Could not play fail sound:', error);
    }
}

function playSuccessSound() {
    // Victory fanfare (bright and triumphant)
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        
        const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51, 1567.98, 2093.00]; // C5, E5, G5, C6, E6, G6, C7
        const noteDuration = 0.1;
        
        notes.forEach((frequency, index) => {
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime + index * noteDuration);
            oscillator.type = 'sine';
            
            gainNode.gain.setValueAtTime(0, audioContext.currentTime + index * noteDuration);
            gainNode.gain.linearRampToValueAtTime(0.5, audioContext.currentTime + index * noteDuration + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + index * noteDuration + noteDuration);
            
            oscillator.start(audioContext.currentTime + index * noteDuration);
            oscillator.stop(audioContext.currentTime + index * noteDuration + noteDuration);
        });
    } catch (error) {
        console.log('Could not play success sound:', error);
    }
}




// DOM Elements
const displayGuestName = document.getElementById('display-guest-name');
const displayHostName = document.getElementById('display-host-name');
const displayGuestPoints = document.getElementById('display-guest-points');
const displayHostPoints = document.getElementById('display-host-points');
const displayGridContainer = document.getElementById('display-grid-container');
const displayGameInterface = document.getElementById('display-game-interface');
const displayMainContent = document.getElementById('display-main-content');
const displayTimer = document.getElementById('display-timer');

// State
let displayWindow = null;
let isGameActive = false;
let currentGameType = null; // 'number', 'help', 'challenge'
let revealedFoods = new Set(); // Track which foods have been revealed
let gridLayout = [1, 2, 3, 4, 5, 6, 7, 8, 'help', 'help', 'help', 'challenge']; // Default layout
let gameData = null;
let foodMapping = {
    1: '🍎', 2: '🍕', 3: '🍔', 4: '🥗',
    5: '🥪', 6: '🌮', 7: '🌭', 8: '🥙'
};
let foodsHidden = true; // Track if foods are currently hidden
let foodRevealInterval = null; // Track the food reveal interval

// Load game data from JSON file
async function loadGameData() {
    try {
        // First try to load from localStorage (user's saved data)
        const savedData = localStorage.getItem('eatOrFeedGameData');
        if (savedData) {
            gameData = JSON.parse(savedData);
            console.log('Display game data loaded from localStorage:', gameData);
        } else {
            // If no saved data, try to load from JSON file
            const response = await fetch('game-data.json');
            if (!response.ok) {
                throw new Error('Failed to load game data');
            }
            gameData = await response.json();
            console.log('Display game data loaded from JSON file:', gameData);
        }
        
        // Update food mapping based on JSON data
        updateFoodMapping();
        
        // Update food icons display
        updateFoodIcons();
        
    } catch (error) {
        console.error('Error loading game data:', error);
        // Continue with default values if JSON loading fails
    }
}

// Update food mapping from JSON data
function updateFoodMapping() {
    if (!gameData || !gameData.foods || !gameData.numberMapping) {
        return;
    }
    
    // Clear existing mapping
    foodMapping = {};
    
    // Build new mapping from JSON data
    Object.keys(gameData.numberMapping).forEach(number => {
        const foodId = gameData.numberMapping[number];
        const food = gameData.foods.find(f => f.id === foodId);
        if (food) {
            // Use imagePath directly - simple and reliable
            const imageSrc = food.imagePath || 'images/foods/default.jpg';
            foodMapping[parseInt(number)] = imageSrc;
        }
    });
    
    console.log('Display food mapping updated:', foodMapping);
}

// Update food icons display based on JSON data
function updateFoodIcons() {
    if (!gameData || !gameData.foods || !gameData.numberMapping) {
        return;
    }
    
    // Create array of all 12 foods with their numbers
    const allFoods = [];
    for (let i = 1; i <= 12; i++) {
        const foodId = gameData.numberMapping[i];
        const food = gameData.foods.find(f => f.id === foodId);
        const imageSrc = food ? (food.imagePath || 'images/foods/default.jpg') : 'images/foods/default.jpg';
        const isGameFood = i <= 8; // Only 1-8 are game foods
        
        allFoods.push({
            number: i,
            food: food,
            imageSrc: imageSrc,
            isGameFood: isGameFood
        });
    }
    
    // Shuffle the array randomly
    const shuffledFoods = [...allFoods].sort(() => Math.random() - 0.5);
    
    // Split into two groups of 6
    const leftFoods = shuffledFoods.slice(0, 6);
    const rightFoods = shuffledFoods.slice(6, 12);
    
    // Update guest food icons (left panel)
    const guestFoodIcons = document.getElementById('display-guest-food-icons');
    if (guestFoodIcons) {
        guestFoodIcons.innerHTML = '';
        leftFoods.forEach(foodData => {
            if (foodsHidden) {
                // Completely hide all foods when foodsHidden is true
                guestFoodIcons.innerHTML += `<div class="food-icon" data-number="${foodData.number}" style="display: none;"></div>`;
            } else if (foodData.isGameFood && foodData.food && foodData.food.hideDisplay && !revealedFoods.has(foodData.food.id)) {
                // Show question mark for hidden game foods that haven't been revealed
                guestFoodIcons.innerHTML += `<div class="food-icon" data-number="${foodData.number}" style="display: flex; align-items: center; justify-content: center; font-size: 11rem; font-weight: bold; color: rgb(255,0,0);">?</div>`;
            } else {
                const visualClass = foodData.isGameFood ? '' : ' visual-only';
                guestFoodIcons.innerHTML += `<div class="food-icon${visualClass}" data-number="${foodData.number}"><img src="${foodData.imageSrc}" alt="${foodData.food ? foodData.food.name : 'Food'}" style="width: 100%; height: 100%; object-fit: contain;"></div>`;
            }
        });
    }
    
    // Update host food icons (right panel)
    const hostFoodIcons = document.getElementById('display-host-food-icons');
    if (hostFoodIcons) {
        hostFoodIcons.innerHTML = '';
        rightFoods.forEach(foodData => {
            if (foodsHidden) {
                // Completely hide all foods when foodsHidden is true
                hostFoodIcons.innerHTML += `<div class="food-icon" data-number="${foodData.number}" style="display: none;"></div>`;
            } else if (foodData.isGameFood && foodData.food && foodData.food.hideDisplay && !revealedFoods.has(foodData.food.id)) {
                // Show question mark for hidden game foods that haven't been revealed
                hostFoodIcons.innerHTML += `<div class="food-icon" data-number="${foodData.number}" style="display: flex; align-items: center; justify-content: center; font-size: 11rem; font-weight: bold; color: rgb(255,0,0);">?</div>`;
            } else {
                const visualClass = foodData.isGameFood ? '' : ' visual-only';
                hostFoodIcons.innerHTML += `<div class="food-icon${visualClass}" data-number="${foodData.number}"><img src="${foodData.imageSrc}" alt="${foodData.food ? foodData.food.name : 'Food'}" style="width: 100%; height: 100%; object-fit: contain;"></div>`;
            }
        });
    }
    
    console.log('Display food icons updated with random order');
}

// Update food icons with reveal (show selected food even if hidden)
function updateFoodIconsWithReveal() {
    if (!gameData || !gameData.foods || !gameData.numberMapping) {
        return;
    }
    
    // Get current food order from the DOM (don't randomize)
    const guestIcons = document.querySelectorAll('#display-guest-food-icons .food-icon');
    const hostIcons = document.querySelectorAll('#display-host-food-icons .food-icon');
    
    // Update guest food icons (preserve current order)
    guestIcons.forEach(icon => {
        const number = parseInt(icon.getAttribute('data-number'));
        const foodId = gameData.numberMapping[number];
        const food = gameData.foods.find(f => f.id === foodId);
        const isGameFood = number <= 8;
        
        if (foodsHidden) {
            // Completely hide all foods when foodsHidden is true
            icon.style.display = 'none';
        } else if (isGameFood && food && food.hideDisplay && !revealedFoods.has(foodId)) {
            // Show question mark for hidden game foods that haven't been revealed
            const disabledClass = icon.classList.contains('disabled') ? ' disabled' : '';
            icon.className = `food-icon${disabledClass}`;
            icon.style.display = 'flex';
            icon.innerHTML = `<div style="display: flex; align-items: center; justify-content: center; font-size: 11rem; font-weight: bold; color: rgb(255,0,0);">?</div>`;
        } else {
            // Show actual food image
            const imageSrc = food ? (food.imagePath || 'images/foods/default.jpg') : 'images/foods/default.jpg';
            const visualClass = isGameFood ? '' : ' visual-only';
            const disabledClass = icon.classList.contains('disabled') ? ' disabled' : '';
            icon.className = `food-icon${visualClass}${disabledClass}`;
            icon.style.display = 'flex';
            icon.innerHTML = `<img src="${imageSrc}" alt="${food ? food.name : 'Food'}" style="width: 100%; height: 100%; object-fit: contain;">`;
        }
    });
    
    // Update host food icons (preserve current order)
    hostIcons.forEach(icon => {
        const number = parseInt(icon.getAttribute('data-number'));
        const foodId = gameData.numberMapping[number];
        const food = gameData.foods.find(f => f.id === foodId);
        const isGameFood = number <= 8;
        
        if (foodsHidden) {
            // Completely hide all foods when foodsHidden is true
            icon.style.display = 'none';
        } else if (isGameFood && food && food.hideDisplay && !revealedFoods.has(foodId)) {
            // Show question mark for hidden game foods that haven't been revealed
            const disabledClass = icon.classList.contains('disabled') ? ' disabled' : '';
            icon.className = `food-icon${disabledClass}`;
            icon.style.display = 'flex';
            icon.innerHTML = `<div style="display: flex; align-items: center; justify-content: center; font-size: 11rem; font-weight: bold; color: rgb(255,0,0);">?</div>`;
        } else {
            // Show actual food image
            const imageSrc = food ? (food.imagePath || 'images/foods/default.jpg') : 'images/foods/default.jpg';
            const visualClass = isGameFood ? '' : ' visual-only';
            const disabledClass = icon.classList.contains('disabled') ? ' disabled' : '';
            icon.className = `food-icon${visualClass}${disabledClass}`;
            icon.style.display = 'flex';
            icon.innerHTML = `<img src="${imageSrc}" alt="${food ? food.name : 'Food'}" style="width: 100%; height: 100%; object-fit: contain;">`;
        }
    });
}

// Update food order based on main game
function updateFoodOrder(guestOrder, hostOrder) {
    if (!gameData || !gameData.foods || !gameData.numberMapping) {
        return;
    }
    
    // Update guest food icons with specific order
    const guestFoodIcons = document.getElementById('display-guest-food-icons');
    if (guestFoodIcons && guestOrder) {
        guestFoodIcons.innerHTML = '';
        guestOrder.forEach(number => {
            const foodId = gameData.numberMapping[number];
            const food = gameData.foods.find(f => f.id === foodId);
            const isGameFood = number <= 8;
            
            if (foodsHidden) {
                // Completely hide all foods when foodsHidden is true
                guestFoodIcons.innerHTML += `<div class="food-icon" data-number="${number}" style="display: none;"></div>`;
            } else if (isGameFood && food && food.hideDisplay && !revealedFoods.has(foodId)) {
                // Show question mark for hidden game foods that haven't been revealed
                guestFoodIcons.innerHTML += `<div class="food-icon" data-number="${number}" style="display: flex; align-items: center; justify-content: center; font-size: 11rem; font-weight: bold; color: rgb(255,0,0);">?</div>`;
            } else {
                const imageSrc = food ? (food.imagePath || 'images/foods/default.jpg') : 'images/foods/default.jpg';
                const visualClass = isGameFood ? '' : ' visual-only';
                guestFoodIcons.innerHTML += `<div class="food-icon${visualClass}" data-number="${number}"><img src="${imageSrc}" alt="${food ? food.name : 'Food'}" style="width: 100%; height: 100%; object-fit: contain;"></div>`;
            }
        });
    }
    
    // Update host food icons with specific order
    const hostFoodIcons = document.getElementById('display-host-food-icons');
    if (hostFoodIcons && hostOrder) {
        hostFoodIcons.innerHTML = '';
        hostOrder.forEach(number => {
            const foodId = gameData.numberMapping[number];
            const food = gameData.foods.find(f => f.id === foodId);
            const isGameFood = number <= 8;
            
            if (foodsHidden) {
                // Completely hide all foods when foodsHidden is true
                hostFoodIcons.innerHTML += `<div class="food-icon" data-number="${number}" style="display: none;"></div>`;
            } else if (isGameFood && food && food.hideDisplay && !revealedFoods.has(foodId)) {
                // Show question mark for hidden game foods that haven't been revealed
                hostFoodIcons.innerHTML += `<div class="food-icon" data-number="${number}" style="display: flex; align-items: center; justify-content: center; font-size: 11rem; font-weight: bold; color: rgb(255,0,0);">?</div>`;
            } else {
                const imageSrc = food ? (food.imagePath || 'images/foods/default.jpg') : 'images/foods/default.jpg';
                const visualClass = isGameFood ? '' : ' visual-only';
                hostFoodIcons.innerHTML += `<div class="food-icon${visualClass}" data-number="${number}"><img src="${imageSrc}" alt="${food ? food.name : 'Food'}" style="width: 100%; height: 100%; object-fit: contain;"></div>`;
            }
        });
    }
    
    console.log('Display food order updated to match main game');
}

// Randomize food order (for new game)
function randomizeFoodOrder() {
    if (!gameData || !gameData.foods || !gameData.numberMapping) {
        return;
    }
    
    // Create array of all 12 foods with their numbers
    const allFoods = [];
    for (let i = 1; i <= 12; i++) {
        const foodId = gameData.numberMapping[i];
        const food = gameData.foods.find(f => f.id === foodId);
        const imageSrc = food ? (food.imagePath || 'images/foods/default.jpg') : 'images/foods/default.jpg';
        const isGameFood = i <= 8; // Only 1-8 are game foods
        
        allFoods.push({
            number: i,
            food: food,
            imageSrc: imageSrc,
            isGameFood: isGameFood
        });
    }
    
    // Use a more robust shuffling algorithm
    for (let i = allFoods.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [allFoods[i], allFoods[j]] = [allFoods[j], allFoods[i]];
    }
    
    // Split into two groups of 6
    const leftFoods = allFoods.slice(0, 6);
    const rightFoods = allFoods.slice(6, 12);
    
    // Update guest food icons (left panel)
    const guestFoodIcons = document.getElementById('display-guest-food-icons');
    if (guestFoodIcons) {
        guestFoodIcons.innerHTML = '';
        leftFoods.forEach(foodData => {
            if (foodsHidden) {
                // Completely hide all foods when foodsHidden is true
                guestFoodIcons.innerHTML += `<div class="food-icon" data-number="${foodData.number}" style="display: none;"></div>`;
            } else if (foodData.isGameFood && foodData.food && foodData.food.hideDisplay && !revealedFoods.has(foodData.food.id)) {
                // Show question mark for hidden game foods that haven't been revealed
                guestFoodIcons.innerHTML += `<div class="food-icon" data-number="${foodData.number}" style="display: flex; align-items: center; justify-content: center; font-size: 11rem; font-weight: bold; color: rgb(255,0,0);">?</div>`;
            } else {
                const visualClass = foodData.isGameFood ? '' : ' visual-only';
                guestFoodIcons.innerHTML += `<div class="food-icon${visualClass}" data-number="${foodData.number}"><img src="${foodData.imageSrc}" alt="${foodData.food ? foodData.food.name : 'Food'}" style="width: 100%; height: 100%; object-fit: contain;"></div>`;
            }
        });
    }
    
    // Update host food icons (right panel)
    const hostFoodIcons = document.getElementById('display-host-food-icons');
    if (hostFoodIcons) {
        hostFoodIcons.innerHTML = '';
        rightFoods.forEach(foodData => {
            if (foodsHidden) {
                // Completely hide all foods when foodsHidden is true
                hostFoodIcons.innerHTML += `<div class="food-icon" data-number="${foodData.number}" style="display: none;"></div>`;
            } else if (foodData.isGameFood && foodData.food && foodData.food.hideDisplay && !revealedFoods.has(foodData.food.id)) {
                // Show question mark for hidden game foods that haven't been revealed
                hostFoodIcons.innerHTML += `<div class="food-icon" data-number="${foodData.number}" style="display: flex; align-items: center; justify-content: center; font-size: 11rem; font-weight: bold; color: rgb(255,0,0);">?</div>`;
            } else {
                const visualClass = foodData.isGameFood ? '' : ' visual-only';
                hostFoodIcons.innerHTML += `<div class="food-icon${visualClass}" data-number="${foodData.number}"><img src="${foodData.imageSrc}" alt="${foodData.food ? foodData.food.name : 'Food'}" style="width: 100%; height: 100%; object-fit: contain;"></div>`;
            }
        });
    }
}

// Initialize display
document.addEventListener('DOMContentLoaded', async function() {
    console.log('Display view initialized');
    
    // Load game data
    await loadGameData();
    
    // Hide foods by default
    hideAllFoods();
    
    // Listen for messages from control panel
    window.addEventListener('message', handleControlPanelMessage);
});

function handleControlPanelMessage(event) {
    // Only accept messages from same origin for security
    if (event.origin !== window.location.origin) {
        return;
    }
    
    const message = event.data;
    console.log('Display received message:', message);
    
    switch (message.type) {
        case 'adminDataUpdated':
            console.log('Admin data updated, refreshing display...');
            
            // If we have the updated data directly, use it
            if (message.data) {
                gameData = message.data;
                console.log('Using updated data from admin panel in display:', gameData);
            }
            
            loadGameData().then(() => {
                updateFoodIcons();
                console.log('Display food icons updated from admin changes');
            });
            break;
        case 'updateFoodOrder':
            console.log('Updating food order from main game...');
            updateFoodOrder(message.guestOrder, message.hostOrder);
            break;
        case 'updateNames':
            updateNames(message.guestName, message.hostName);
            break;
        case 'updatePoints':
            updatePoints(message.guestPoints, message.hostPoints);
            break;
        case 'showNumber':
            showNumber(message.number, message.food, message.foodId);
            break;
        case 'showHelp':
            showHelp(message.helpType, message.helpText);
            break;
        case 'showChallenge':
            showChallenge(message.challengeText);
            break;
        case 'showSuperGame':
            console.log('Display received showSuperGame message:', message);
            showSuperGame(message.foodId, message.food);
            break;
        case 'startTimer':
            startTimer(message.timeLeft, message.gameType, message.foodInfo);
            break;
        case 'hideGameInterface':
            hideGameInterface();
            break;
        case 'updateGrid':
            updateGrid(message.gridLayout);
            break;
        case 'resetGame':
            resetGame();
            break;
        case 'disableItems':
            disableItems(message.disabledNumbers, message.disabledHelps, message.disabledChallenge);
            break;
        case 'showResult':
            showResult(message.success, message.points, message.gameType);
            break;
        case 'showEndGame':
            showEndGame(message.guestName, message.guestPoints);
            break;
        case 'hideEndGame':
            hideEndGame();
            break;
        case 'revealFood':
            revealFood(message.foodId, message.number);
            break;
        case 'success':
            playSuccessSound();
            break;
        case 'fail':
            playFailSound();
            break;
        case 'revealFoods':
            revealFoodsSequentially();
            break;
        case 'hideFoods':
            hideAllFoods();
            break;
    }
}

function updateNames(guestName, hostName) {
    displayGuestName.textContent = guestName || 'Guest Name';
    displayHostName.textContent = hostName || 'Host Name';
}

function updatePoints(guestPoints, hostPoints) {
    displayGuestPoints.textContent = guestPoints || 0;
    displayHostPoints.textContent = hostPoints || 0;
}

function showNumber(number, food, foodId) {
    currentGameType = 'number';
    isGameActive = true;
    
    // Hide all grid squares
    const gridSquares = displayGridContainer.querySelectorAll('.grid-square');
    gridSquares.forEach(square => {
        square.style.display = 'none';
    });
    
    // Show only the number initially
    displayMainContent.innerHTML = `
        <div style="display: flex; flex-direction: column; align-items: center; gap: 20px;">
            <div style="font-size: 30rem; font-weight: bold; animation: scaleUp 0.5s ease-out;">${number}</div>
        </div>
    `;
    
    // Store the food image path and ID for later use
    displayMainContent.setAttribute('data-food-image', food);
    displayMainContent.setAttribute('data-food-id', foodId);
    
    // Hide timer initially
    displayTimer.style.display = 'none';
    
    // Show game interface
    displayGameInterface.style.display = 'flex';
}

function showHelp(helpType, helpText) {
    currentGameType = 'help';
    isGameActive = true;
    
    // Hide all grid squares
    const gridSquares = displayGridContainer.querySelectorAll('.grid-square');
    gridSquares.forEach(square => {
        square.style.display = 'none';
    });
    
    // Show help image and text
    displayMainContent.innerHTML = `
        <div style="display: flex; flex-direction: column; align-items: center; gap: 20px; animation: scaleUp 0.5s ease-out;">
            <img src="images/${helpType}.png" alt="${helpType}" style="max-width: 450px; max-height: 450px;">
            <div style="font-size: 2.5rem; text-align: center; max-width: 100%; line-height: 1.4;">${helpText}</div>
        </div>
    `;
    
    // Hide timer initially
    displayTimer.style.display = 'none';
    
    // Show game interface
    displayGameInterface.style.display = 'flex';
}

function showChallenge(challengeText) {
    currentGameType = 'challenge';
    isGameActive = true;
    
    // Hide all grid squares
    const gridSquares = displayGridContainer.querySelectorAll('.grid-square');
    gridSquares.forEach(square => {
        square.style.display = 'none';
    });
    
    // Show challenge symbol and text
    displayMainContent.innerHTML = `
        <div style="display: flex; flex-direction: column; align-items: center; gap: 20px; animation: scaleUp 0.5s ease-out;">
            <div style="font-size: 10rem; font-weight: bold;">ჩ</div>
            <div style="font-size: 2.5rem; text-align: center; max-width: 100%; line-height: 1.4;">${challengeText}</div>
        </div>
    `;
    
    // Hide timer initially
    displayTimer.style.display = 'none';
    
    // Show game interface
    displayGameInterface.style.display = 'flex';
}

function showSuperGame(foodId, food) {
    console.log('Display received showSuperGame:', { foodId, food });
    currentGameType = 'superGame';
    isGameActive = true;
    
    // Hide all grid squares
    const gridSquares = displayGridContainer.querySelectorAll('.grid-square');
    gridSquares.forEach(square => {
        square.style.display = 'none';
    });
    
    // Show super game title and food
    let foodDisplay = '';
    if (food && food.imagePath) {
        foodDisplay = `<img src="${food.imagePath}" alt="${food.name}" style="width: 200px; height: 200px; object-fit: contain;">`;
    }
    
    displayMainContent.innerHTML = `
        <div style="display: flex; flex-direction: column; align-items: center; gap: 30px; animation: scaleUp 0.5s ease-out;">
            <div style="font-size: 4rem; font-weight: bold; color: #000; font-family: 'DM Grigol Robakidze', serif;">სუპერ თამაში</div>
            ${foodDisplay}
        </div>
    `;
    
    // Hide timer initially
    displayTimer.style.display = 'none';
    
    // Show game interface
    displayGameInterface.style.display = 'flex';
}

function startTimer(timeLeft, gameType, foodInfo = null) {
    currentGameType = gameType;
    
    // Clear any existing timer
    if (window.displayTimerInterval) {
        clearInterval(window.displayTimerInterval);
        window.displayTimerInterval = null;
    }
    
    // Show timer (hide separate timer for number game type and help/challenge)
    if (gameType === 'number') {
        displayTimer.style.display = 'none';
    } else if (gameType === 'help' || gameType === 'challenge') {
        // Hide the separate timer for help and challenge since we show it in main content
        displayTimer.style.display = 'none';
    } else {
        displayTimer.style.display = 'block';
        displayTimer.textContent = formatTime(timeLeft);
        displayTimer.style.color = '#000'; // Reset color
    }
    
    // Update main content based on game type
    if (gameType === 'number') {
        // Always show the actual food image when timer starts (reveal the food)
        const foodImagePath = displayMainContent.getAttribute('data-food-image') || 'images/foods/default.jpg';
        displayMainContent.innerHTML = `
            <div style="display: flex; flex-direction: column; height: 100%; width: 100%;">
                <div style="flex: 2; display: flex; align-items: center; justify-content: center; width: 100%;">
                    <img src="${foodImagePath}" alt="Food" style="min-width: 350px; min-height: 350px; object-fit: contain; animation: scaleUp 0.5s ease-out;">
                </div>
                <div style="flex: 1; display: flex; align-items: center; justify-content: center; width: 100%;">
                    <div id="timer-display" style="font-size: 20rem; font-weight: bold; color: #000; text-align: center; width: 100%; font-family: 'Arial', 'Helvetica', sans-serif;">${formatTime(timeLeft)}</div>
                </div>
            </div>
        `;
        
        // Also update the food icons to show the actual food (reveal the selected food)
        const foodId = displayMainContent.getAttribute('data-food-id');
        if (foodId) {
            // Add to revealed foods set
            revealedFoods.add(foodId);
            // Update food icons to show the selected food
            updateFoodIconsWithReveal();
        }
    } else if (gameType === 'help') {
        // Store the original help content for later restoration
        const helpContent = displayMainContent.innerHTML;
        displayMainContent.setAttribute('data-original-content', helpContent);
        
        // Show food image and timer if foodInfo is provided, otherwise just timer
        if (foodInfo && foodInfo.food) {
            // foodInfo.food is the image path string, not an object
            const foodImagePath = foodInfo.food || 'images/foods/default.jpg';
            displayMainContent.innerHTML = `
                <div style="display: flex; flex-direction: column; height: 100%; width: 100%;">
                    <div style="flex: 2; display: flex; align-items: center; justify-content: center; width: 100%;">
                        <img src="${foodImagePath}" alt="Food" style="min-width: 350px; min-height: 350px; object-fit: contain; animation: scaleUp 0.5s ease-out;">
                    </div>
                    <div style="flex: 1; display: flex; align-items: center; justify-content: center; width: 100%;">
                        <div id="timer-display" style="font-size: 20rem; font-weight: bold; color: #000; text-align: center; width: 100%; font-family: 'Arial', 'Helvetica', sans-serif;">${formatTime(timeLeft)}</div>
                    </div>
                </div>
            `;
        } else {
            // Show only the timer
            displayMainContent.innerHTML = `
                <div style="display: flex; align-items: center; justify-content: center; height: 100%; width: 100%;">
                    <div id="timer-display" style="font-size: 20rem; font-weight: bold; color: #000; text-align: center; width: 100%; font-family: 'Arial', 'Helvetica', sans-serif;">${formatTime(timeLeft)}</div>
                </div>
            `;
        }
    } else if (gameType === 'challenge') {
        // Store the original challenge content for later restoration
        const challengeContent = displayMainContent.innerHTML;
        displayMainContent.setAttribute('data-original-content', challengeContent);
        
        // Show only the timer
        displayMainContent.innerHTML = `
            <div style="display: flex; align-items: center; justify-content: center; height: 100%; width: 100%;">
                <div id="timer-display" style="font-size: 20rem; font-weight: bold; color: #000; text-align: center; width: 100%; font-family: 'Arial', 'Helvetica', sans-serif;">${formatTime(timeLeft)}</div>
            </div>
        `;
    } else if (gameType === 'superGame') {
        // Keep super game title and food (no "Timer Running!" text)
        const superGameContent = displayMainContent.innerHTML;
        displayMainContent.innerHTML = `
            <div style="display: flex; flex-direction: column; align-items: center; gap: 20px;">
                ${superGameContent}
            </div>
        `;
    }
    
    // Start countdown
    window.displayTimerInterval = setInterval(() => {
        timeLeft--;
        
        // Update timer display (either in main content or separate timer)
        const timerDisplay = document.getElementById('timer-display') || displayTimer;
        timerDisplay.textContent = formatTime(timeLeft);
        
        // Play beep sound at 10 seconds and change color to red
        if (timeLeft === 10) {
            playBeepSound();
            timerDisplay.style.color = 'rgb(255,0,0)';
        }
        
        // Beep every second when time is 10 seconds or less
        if (timeLeft <= 10 && timeLeft > 0) {
            playBeepSound();
            timerDisplay.style.color = 'rgb(255,0,0)';
        }
        
        if (timeLeft <= 0) {
            clearInterval(window.displayTimerInterval);
            window.displayTimerInterval = null;
            // Don't play fail sound here - let the main game handle it to avoid double sounds
            
            // For help and challenge, restore original content before showing timeout
            if (gameType === 'help' || gameType === 'challenge') {
                const originalContent = displayMainContent.getAttribute('data-original-content');
                if (originalContent) {
                    displayMainContent.innerHTML = originalContent;
                    // Remove the stored content attribute
                    displayMainContent.removeAttribute('data-original-content');
                }
            }
            // Don't show extra timeout message - let the main game handle the result display
        }
    }, 1000);
}

function hideGameInterface() {
    // Clear any existing timer
    if (window.displayTimerInterval) {
        clearInterval(window.displayTimerInterval);
        window.displayTimerInterval = null;
    }
    
    // Hide game interface
    displayGameInterface.style.display = 'none';
    
    // Show all grid squares
    const gridSquares = displayGridContainer.querySelectorAll('.grid-square');
    gridSquares.forEach(square => {
        square.style.display = 'flex';
    });
    
    isGameActive = false;
    currentGameType = null;
}

function showEndGame(guestName, guestPoints) {
    currentGameType = 'endGame';
    isGameActive = true;
    
    // Hide all grid squares
    const gridSquares = displayGridContainer.querySelectorAll('.grid-square');
    gridSquares.forEach(square => {
        square.style.display = 'none';
    });
    
    // Create end game content
    displayMainContent.innerHTML = `
        <div class="end-game-display">
            <div class="guest-name-display">${guestName}</div>
            <div class="won-amount-label">მოგებული თანხა</div>
            <div class="guest-points-display">
                <span class="currency-symbol">₾</span>
                <span class="amount">${guestPoints}</span>
            </div>
        </div>
    `;
    
    // Show game interface
    displayGameInterface.style.display = 'flex';
}

function hideEndGame() {
    // Hide game interface
    displayGameInterface.style.display = 'none';
    
    // Show all grid squares
    const gridSquares = displayGridContainer.querySelectorAll('.grid-square');
    gridSquares.forEach(square => {
        square.style.display = 'flex';
    });
    
    // Reset state
    isGameActive = false;
    currentGameType = null;
}

function updateGrid(newGridLayout) {
    // Update the local grid layout
    gridLayout = newGridLayout;
    
    // Update grid squares based on new layout
    const gridSquares = displayGridContainer.querySelectorAll('.grid-square');
    
    // Define help types for each help position
    const helpTypes = ['onion', 'salty', 'tomato'];
    let helpIndex = 0;
    
    gridLayout.forEach((content, index) => {
        if (gridSquares[index]) {
            if (typeof content === 'number') {
                gridSquares[index].textContent = content;
                gridSquares[index].className = 'grid-square';
                gridSquares[index].removeAttribute('data-help-type');
            } else if (content === 'help') {
                // Assign help types in order: onion, salty, tomato
                const helpType = helpTypes[helpIndex % helpTypes.length];
                gridSquares[index].innerHTML = `<img src="images/${helpType}.png" alt="${helpType}" class="help-image">`;
                gridSquares[index].setAttribute('data-help-type', helpType);
                gridSquares[index].className = 'grid-square help-item';
                helpIndex++;
            } else if (content === 'challenge') {
                gridSquares[index].textContent = 'ჩ';
                gridSquares[index].className = 'grid-square challenge-item';
                gridSquares[index].removeAttribute('data-help-type');
            }
        }
    });
    
    console.log('Grid updated:', gridLayout);
}

function resetGame() {
    // Hide game interface
    hideGameInterface();
    
    // Reset points
    displayGuestPoints.textContent = '0';
    displayHostPoints.textContent = '0';
    
    // Reset revealed foods
    revealedFoods.clear();
    
    // Hide all foods again
    hideAllFoods();
    
    // Randomize food order
    randomizeFoodOrder();
    
    // Reset timer
    displayTimer.style.display = 'none';
    displayTimer.style.color = '#000';
    
    console.log('Display game reset');
}

function disableItems(disabledNumbers, disabledHelps, disabledChallenge) {
    console.log('Disabling items:', { disabledNumbers, disabledHelps, disabledChallenge });
    
    const gridSquares = displayGridContainer.querySelectorAll('.grid-square');
    
    gridSquares.forEach((square, index) => {
        square.classList.remove('disabled');
        
        // Check if it's a number square
        if (typeof gridLayout[index] === 'number') {
            const number = gridLayout[index];
            if (disabledNumbers && disabledNumbers.includes(number)) {
                square.classList.add('disabled');
                console.log(`Disabled number ${number} at index ${index}`);
            }
        }
        // Check if it's a help square
        else if (gridLayout[index] === 'help') {
            const helpType = square.getAttribute('data-help-type');
            if (disabledHelps && helpType && disabledHelps.includes(helpType)) {
                square.classList.add('disabled');
                console.log(`Disabled help ${helpType} at index ${index}`);
            }
        }
        // Check if it's a challenge square
        else if (gridLayout[index] === 'challenge') {
            if (disabledChallenge) {
                square.classList.add('disabled');
                console.log(`Disabled challenge at index ${index}`);
            }
        }
    });
    
    // Also disable food icons for completed numbers (new image-based system)
    if (disabledNumbers) {
        const allFoodIcons = document.querySelectorAll('#display-guest-food-icons .food-icon, #display-host-food-icons .food-icon');
        
        allFoodIcons.forEach((icon) => {
            icon.classList.remove('disabled');
            const iconNumber = parseInt(icon.getAttribute('data-number'));
            if (disabledNumbers.includes(iconNumber)) {
                icon.classList.add('disabled');
                console.log(`Disabled food icon with number ${iconNumber}`);
            }
        });
    }
}

function showResult(success, points, gameType) {
    const resultImage = success ? 'images/success.png' : 'images/fail.png';
    const resultText = success ? 'შესრულებულია' : 'ვერ შესრულდა';
    const pointsText = `${points > 0 ? '+' : ''}${points} ₾`;
    
    // Clear any existing timer
    if (window.displayTimerInterval) {
        clearInterval(window.displayTimerInterval);
        window.displayTimerInterval = null;
    }
    
    // Hide timer
    displayTimer.style.display = 'none';
    
    // For help and challenge, restore original content first, then show result
    if (gameType === 'help' || gameType === 'challenge') {
        const originalContent = displayMainContent.getAttribute('data-original-content');
        if (originalContent) {
            displayMainContent.innerHTML = originalContent;
            // Remove the stored content attribute
            displayMainContent.removeAttribute('data-original-content');
        }
        
        // Show result overlay on top of restored content
        displayMainContent.innerHTML = `
            <div style="display: flex; flex-direction: column; align-items: center; gap: 20px; animation: scaleUp 0.5s ease-out;">
                <img src="${resultImage}" alt="${success ? 'Success' : 'Fail'}" style="width: 300px; height: 300px; object-fit: contain;">
                <div style="font-size: 5rem; font-weight: bold;">${resultText}</div>
                <div style="font-size: 5rem; font-weight: bold; color: ${success ? '#28a745' : 'rgb(255,0,0)'};">${pointsText}</div>
            </div>
        `;
    } else {
        // For other game types, show result directly
        displayMainContent.innerHTML = `
            <div style="display: flex; flex-direction: column; align-items: center; gap: 20px; animation: scaleUp 0.5s ease-out;">
                <img src="${resultImage}" alt="${success ? 'Success' : 'Fail'}" style="width: 300px; height: 300px; object-fit: contain;">
                <div style="font-size: 5rem; font-weight: bold;">${resultText}</div>
                <div style="font-size: 5rem; font-weight: bold; color: ${success ? '#28a745' : 'rgb(255,0,0)'};">${pointsText}</div>
            </div>
        `;
    }
    
    // Hide after 3 seconds
    setTimeout(() => {
        hideGameInterface();
    }, 3000);
}

function revealFood(foodId, number) {
    console.log('Revealing food:', { foodId, number });
    
    // Add to revealed foods set
    revealedFoods.add(foodId);
    
    // Update food icons to show the revealed food
    updateFoodIconsWithReveal();
    
    console.log('Food revealed successfully');
}

function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
}

// Function to reveal foods one by one from left to right
function revealFoodsSequentially() {
    if (!gameData || !gameData.foods || !gameData.numberMapping) {
        return;
    }
    
    // Clear any existing reveal interval
    if (foodRevealInterval) {
        clearInterval(foodRevealInterval);
        foodRevealInterval = null;
    }
    
    // Get all food icons in order (left to right)
    const guestIcons = document.querySelectorAll('#display-guest-food-icons .food-icon');
    const hostIcons = document.querySelectorAll('#display-host-food-icons .food-icon');
    const allIcons = [...guestIcons, ...hostIcons];
    
    let currentIndex = 0;
    
    // Start revealing foods one by one every 1 second
    foodRevealInterval = setInterval(() => {
        if (currentIndex < allIcons.length) {
            const icon = allIcons[currentIndex];
            const number = parseInt(icon.getAttribute('data-number'));
            const foodId = gameData.numberMapping[number];
            const food = gameData.foods.find(f => f.id === foodId);
            const isGameFood = number <= 8;
            
            // Make the icon visible first with initial scale 0
            icon.style.display = 'flex';
            icon.style.transform = 'scale(0)';
            icon.style.opacity = '0';
            
            if (isGameFood && food) {
                if (food.hideDisplay && !revealedFoods.has(food.id)) {
                    // Show question mark for hidden game foods
                    icon.innerHTML = `<div style="display: flex; align-items: center; justify-content: center; font-size: 11rem; font-weight: bold; color: rgb(255,0,0);">?</div>`;
                } else {
                    // Show the actual food image
                    const imageSrc = food.imagePath || 'images/foods/default.jpg';
                    const visualClass = isGameFood ? '' : ' visual-only';
                    const disabledClass = icon.classList.contains('disabled') ? ' disabled' : '';
                    icon.className = `food-icon${visualClass}${disabledClass}`;
                    icon.innerHTML = `<img src="${imageSrc}" alt="${food.name}" style="width: 100%; height: 100%; object-fit: contain;">`;
                }
            } else {
                // For non-game foods, show the image
                const imageSrc = food ? (food.imagePath || 'images/foods/default.jpg') : 'images/foods/default.jpg';
                const visualClass = isGameFood ? '' : ' visual-only';
                const disabledClass = icon.classList.contains('disabled') ? ' disabled' : '';
                icon.className = `food-icon${visualClass}${disabledClass}`;
                icon.innerHTML = `<img src="${imageSrc}" alt="${food ? food.name : 'Food'}" style="width: 100%; height: 100%; object-fit: contain;">`;
            }
            
            // Trigger the animation by adding the class after a small delay
            setTimeout(() => {
                icon.classList.add('food-reveal-animation');
            }, 50);
            
            currentIndex++;
        } else {
            // All foods revealed, clear interval
            clearInterval(foodRevealInterval);
            foodRevealInterval = null;
            foodsHidden = false; // Mark foods as no longer hidden
        }
    }, 1000); // 1 second interval
}

// Function to hide all foods again
function hideAllFoods() {
    foodsHidden = true;
    
    // Clear any existing reveal interval
    if (foodRevealInterval) {
        clearInterval(foodRevealInterval);
        foodRevealInterval = null;
    }
    
    // Remove animation classes and reset transforms from all food icons
    const allIcons = document.querySelectorAll('#display-guest-food-icons .food-icon, #display-host-food-icons .food-icon');
    allIcons.forEach(icon => {
        icon.classList.remove('food-reveal-animation');
        icon.style.transform = '';
        icon.style.opacity = '';
    });
    
    // Update food icons to hide them
    updateFoodIcons();
}

// Handle window close
window.addEventListener('beforeunload', function() {
    // Notify control panel that display is closing
    if (window.opener) {
        window.opener.postMessage({ type: 'displayClosed' }, '*');
    }
});
