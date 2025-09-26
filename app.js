// Game state
let gameState = {
    guestName: '',
    hostName: '',
    guestPoints: 0,
    hostPoints: 0,
    selectedSquares: [],
    currentPlayer: 'guest' // 'guest' or 'host'
};

// Action history for back button
let actionHistory = [];
let undoneActions = []; // For redo functionality

// Grid layout - numbers 1-8 are fixed, help and challenge are shuffled
let gridLayout = [1, 2, 3, 4, 5, 6, 7, 8, 'help', 'help', 'help', 'challenge'];

// Drag and drop state
let draggedElement = null;
let draggedIndex = null;


// Game state
let selectedNumber = null;
let selectedPlayer = null;
let lastSelectedNumberForHelp = null; // Store the last selected number for help display
let gameTimer = null;
let gameTimeLeft = 180; // 3 minutes in seconds
let isGameActive = false;
let completedNumbers = new Set(); // Track completed numbers

// Load game data from JSON file
async function loadGameData() {
    try {
        // First try to load from localStorage (user's saved data)
        const savedData = localStorage.getItem('eatOrFeedGameData');
        if (savedData) {
            gameData = JSON.parse(savedData);
            console.log('Game data loaded from localStorage:', gameData);
        } else {
            // If no saved data, try to load from JSON file
            const response = await fetch('game-data.json');
            if (!response.ok) {
                throw new Error('Failed to load game data');
            }
            gameData = await response.json();
            console.log('Game data loaded from JSON file:', gameData);
        }
        
        // Update food mapping based on JSON data
        updateFoodMapping();
        
        // Update help texts
        updateHelpTexts();
        
        // Update challenge text
        updateChallengeText();
        
        // Initialize super game config if not present
        if (!gameData.superGame) {
            gameData.superGame = {
                successMultiplier: 2,
                failPoints: 0,
                foodId: ''
            };
            console.log('Initialized super game config:', gameData.superGame);
        } else {
            console.log('Loaded super game config:', gameData.superGame);
        }
        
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
    
    console.log('Food mapping updated:', foodMapping);
}

// Update help texts from JSON data
function updateHelpTexts() {
    if (!gameData || !gameData.helpers) {
        return;
    }
    
    // Get active helpers (only the ones that are currently active)
    const activeHelpers = gameData.helpers.filter(helper => 
        gameData.activeHelpers && gameData.activeHelpers.includes(helper.id)
    );
    
    // If no active helpers, use all helpers
    const helpersToUse = activeHelpers.length > 0 ? activeHelpers : gameData.helpers.slice(0, 3);
    
    // Create a shuffled copy of the help text pool
    const shuffledTexts = [...helpTextPool].sort(() => Math.random() - 0.5);
    
    // Assign random texts to helpers
    helpersToUse.forEach((helper, index) => {
        const textIndex = index % shuffledTexts.length; // Ensure we don't go out of bounds
        helpTexts[helper.name.toLowerCase()] = shuffledTexts[textIndex];
    });
    
    console.log('Help texts randomly assigned:', helpTexts);
}

// Update challenge text from JSON data
function updateChallengeText() {
    if (!gameData || !gameData.challenges || gameData.challenges.length === 0) {
        return;
    }
    
    // Use the first challenge's text
    challengeText = gameData.challenges[0].text;
    console.log('Challenge text updated:', challengeText);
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
        const clickableClass = isGameFood ? '' : ' visual-only';
        
        allFoods.push({
            number: i,
            food: food,
            imageSrc: imageSrc,
            isGameFood: isGameFood,
            clickableClass: clickableClass
        });
    }
    
    // Shuffle the array randomly
    const shuffledFoods = [...allFoods].sort(() => Math.random() - 0.5);
    
    // Split into two groups of 6
    const leftFoods = shuffledFoods.slice(0, 6);
    const rightFoods = shuffledFoods.slice(6, 12);
    
    // Update guest food icons (left panel)
    const guestFoodIcons = document.getElementById('guest-food-icons');
    if (guestFoodIcons) {
        guestFoodIcons.innerHTML = '';
        leftFoods.forEach(foodData => {
            guestFoodIcons.innerHTML += `<div class="food-icon${foodData.clickableClass}" draggable="true" data-number="${foodData.number}"><img src="${foodData.imageSrc}" alt="${foodData.food ? foodData.food.name : 'Food'}" style="width: 100%; height: 100%; object-fit: contain; border-radius: 4px;"></div>`;
        });
    }
    
    // Update host food icons (right panel)
    const hostFoodIcons = document.getElementById('host-food-icons');
    if (hostFoodIcons) {
        hostFoodIcons.innerHTML = '';
        rightFoods.forEach(foodData => {
            hostFoodIcons.innerHTML += `<div class="food-icon${foodData.clickableClass}" draggable="true" data-number="${foodData.number}"><img src="${foodData.imageSrc}" alt="${foodData.food ? foodData.food.name : 'Food'}" style="width: 100%; height: 100%; object-fit: contain; border-radius: 4px;"></div>`;
        });
    }
    
    // Add drag and drop functionality
    setupDragAndDrop();
    
    // Set up periodic check for missing icons
    setTimeout(() => {
        checkAndRestoreFoodIcons();
    }, 1000);
    
    console.log('Food icons updated with random order');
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
        const clickableClass = isGameFood ? '' : ' visual-only';
        
        allFoods.push({
            number: i,
            food: food,
            imageSrc: imageSrc,
            isGameFood: isGameFood,
            clickableClass: clickableClass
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
    const guestFoodIcons = document.getElementById('guest-food-icons');
    if (guestFoodIcons) {
        guestFoodIcons.innerHTML = '';
        leftFoods.forEach(foodData => {
            guestFoodIcons.innerHTML += `<div class="food-icon${foodData.clickableClass}" draggable="true" data-number="${foodData.number}"><img src="${foodData.imageSrc}" alt="${foodData.food ? foodData.food.name : 'Food'}" style="width: 100%; height: 100%; object-fit: contain; border-radius: 4px;"></div>`;
        });
    }
    
    // Update host food icons (right panel)
    const hostFoodIcons = document.getElementById('host-food-icons');
    if (hostFoodIcons) {
        hostFoodIcons.innerHTML = '';
        rightFoods.forEach(foodData => {
            hostFoodIcons.innerHTML += `<div class="food-icon${foodData.clickableClass}" draggable="true" data-number="${foodData.number}"><img src="${foodData.imageSrc}" alt="${foodData.food ? foodData.food.name : 'Food'}" style="width: 100%; height: 100%; object-fit: contain; border-radius: 4px;"></div>`;
        });
    }
    
    // Add drag and drop functionality
    setupDragAndDrop();
    
    // Sync with display
    syncFoodPositionsWithDisplay();
}

// Check and restore any missing food icons
function checkAndRestoreFoodIcons() {
    const guestIcons = document.querySelectorAll('#guest-food-icons .food-icon');
    const hostIcons = document.querySelectorAll('#host-food-icons .food-icon');
    
    // Check if we have the expected number of icons (6 each)
    if (guestIcons.length < 6 || hostIcons.length < 6) {
        console.warn('Missing food icons detected, restoring...');
        updateFoodIcons();
    }
}

// Setup drag and drop functionality for food icons
function setupDragAndDrop() {
    const foodIcons = document.querySelectorAll('.food-icon');
    
    foodIcons.forEach(icon => {
        // Remove existing event listeners
        icon.removeEventListener('dragstart', handleDragStart);
        icon.removeEventListener('dragend', handleDragEnd);
        icon.removeEventListener('dragover', handleDragOver);
        icon.removeEventListener('dragleave', handleDragLeave);
        icon.removeEventListener('drop', handleDrop);
        
        // Add new event listeners
        icon.addEventListener('dragstart', handleDragStart);
        icon.addEventListener('dragend', handleDragEnd);
        icon.addEventListener('dragover', handleDragOver);
        icon.addEventListener('dragleave', handleDragLeave);
        icon.addEventListener('drop', handleDrop);
    });
}

function handleDragStart(e) {
    // Prevent dragging if already dragging something
    if (draggedElement) {
        e.preventDefault();
        return false;
    }
    
    draggedElement = this;
    this.style.opacity = '0.5';
    this.style.transform = 'scale(1.1)';
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', this.getAttribute('data-number') || '');
    
    // Store the original parent and position
    this.draggedFromParent = this.parentNode;
    this.draggedFromIndex = Array.from(this.parentNode.children).indexOf(this);
    
    // Add visual feedback to all food icons
    const allFoodIcons = document.querySelectorAll('.food-icon');
    allFoodIcons.forEach(icon => {
        if (icon !== this) {
            icon.classList.add('drag-target');
        }
    });
    
    console.log('Drag started:', this.getAttribute('data-number'));
}

function handleDragEnd(e) {
    this.style.opacity = '1';
    this.style.transform = '';
    this.classList.remove('dragging');
    
    // Remove visual feedback from all food icons
    const allFoodIcons = document.querySelectorAll('.food-icon');
    allFoodIcons.forEach(icon => {
        icon.classList.remove('drag-target', 'drag-over');
        // Don't remove the disabled class here - only remove drag-related classes
        if (!icon.classList.contains('disabled')) {
            icon.style.pointerEvents = '';
            icon.style.opacity = '1';
        }
    });
    
    // If drag was cancelled or failed, restore to original position
    if (draggedElement && draggedElement.draggedFromParent) {
        const isStillInParent = Array.from(draggedElement.draggedFromParent.children).includes(draggedElement);
        if (!isStillInParent) {
            console.log('Drag failed, restoring to original position');
            draggedElement.draggedFromParent.insertBefore(draggedElement, draggedElement.draggedFromParent.children[draggedElement.draggedFromIndex]);
        }
    }
    
    draggedElement = null;
}

function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    
    // Add visual feedback for drop target
    this.classList.add('drag-over');
}

function handleDragLeave(e) {
    // Remove visual feedback when leaving drop target
    this.classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    
    if (!draggedElement || draggedElement === this) {
        console.log('No valid drop target');
        return;
    }
    
    try {
        const targetParent = this.parentNode;
        const draggedParent = draggedElement.parentNode;
        
        console.log('Dropping food:', draggedElement.getAttribute('data-number'), 'onto:', this.getAttribute('data-number'));
        
        // If dropping on the same element, do nothing
        if (draggedElement === this) {
            return;
        }
        
        // Store the disabled states before swapping
        const draggedWasDisabled = draggedElement.classList.contains('disabled');
        const targetWasDisabled = this.classList.contains('disabled');
        
        // Clone both elements to preserve their content
        const draggedClone = draggedElement.cloneNode(true);
        const targetClone = this.cloneNode(true);
        
        // Clean up any drag-related classes from clones
        draggedClone.classList.remove('dragging', 'drag-over', 'drag-target');
        targetClone.classList.remove('dragging', 'drag-over', 'drag-target');
        
        // Preserve the disabled states
        if (draggedWasDisabled) {
            draggedClone.classList.add('disabled');
        } else {
            draggedClone.classList.remove('disabled');
        }
        
        if (targetWasDisabled) {
            targetClone.classList.add('disabled');
        } else {
            targetClone.classList.remove('disabled');
        }
        
        // Reset styles
        draggedClone.style.opacity = '1';
        draggedClone.style.transform = '';
        draggedClone.style.pointerEvents = '';
        targetClone.style.opacity = '1';
        targetClone.style.transform = '';
        targetClone.style.pointerEvents = '';
        
        // Swap the elements
        draggedParent.replaceChild(targetClone, draggedElement);
        targetParent.replaceChild(draggedClone, this);
        
        // Update the draggedElement reference to null
        draggedElement = null;
        
        // Re-setup drag and drop for the new elements
        setupDragAndDrop();
        
        // Check for missing icons after a short delay
        setTimeout(() => {
            checkAndRestoreFoodIcons();
        }, 100);
        
        // Sync with display
        syncFoodPositionsWithDisplay();
        
        console.log('Food successfully swapped');
        
    } catch (error) {
        console.error('Error during drop:', error);
        
        // Try to restore the element
        if (draggedElement && draggedElement.draggedFromParent) {
            try {
                draggedElement.draggedFromParent.insertBefore(draggedElement, draggedElement.draggedFromParent.children[draggedElement.draggedFromIndex]);
                console.log('Element restored to original position');
            } catch (restoreError) {
                console.error('Failed to restore element:', restoreError);
            }
        }
    }
}

// Sync food positions with display window
function syncFoodPositionsWithDisplay() {
    if (displayWindow && !displayWindow.closed) {
        // Get current food order from both panels
        const guestIcons = document.querySelectorAll('#guest-food-icons .food-icon');
        const hostIcons = document.querySelectorAll('#host-food-icons .food-icon');
        
        const guestOrder = Array.from(guestIcons).map(icon => icon.getAttribute('data-number'));
        const hostOrder = Array.from(hostIcons).map(icon => icon.getAttribute('data-number'));
        
        // Send to display window
        displayWindow.postMessage({
            type: 'updateFoodOrder',
            guestOrder: guestOrder,
            hostOrder: hostOrder
        }, '*');
        
        console.log('Food positions synced with display');
    }
}

// Load game state from localStorage on page load
function loadGameState() {
    const savedState = localStorage.getItem('eatOrFeedGameState');
    if (savedState) {
        const parsedState = JSON.parse(savedState);
        // Load names from localStorage if they exist
        gameState.guestName = parsedState.guestName || '';
        gameState.hostName = parsedState.hostName || '';
        gameState.guestPoints = parsedState.guestPoints || 0;
        gameState.hostPoints = parsedState.hostPoints || 0;
        
        // Load completed numbers
        if (parsedState.completedNumbers) {
            completedNumbers = new Set(parsedState.completedNumbers);
        }
        
        // Load grid layout
        if (parsedState.gridLayout) {
            gridLayout = parsedState.gridLayout;
        }
        
        // Load action history
        if (parsedState.actionHistory) {
            actionHistory = parsedState.actionHistory;
        }
        
        // Load undone actions
        if (parsedState.undoneActions) {
            undoneActions = parsedState.undoneActions;
        }
        
        console.log('Game state loaded from localStorage:', parsedState);
    } else {
        // Only clear names if no saved state exists (first time loading)
        gameState.guestName = '';
        gameState.hostName = '';
    }
    
    // Update name input fields with loaded values
    guestNameInput.value = gameState.guestName;
    hostNameInput.value = gameState.hostName;
    
    // Update player button texts with loaded names
    updatePlayerButtonTexts();
    
    // Update display button state after loading
    updateDisplayButtonState();
}

// Save game state to localStorage
function saveGameState() {
    const stateToSave = {
        guestName: gameState.guestName,
        hostName: gameState.hostName,
        guestPoints: gameState.guestPoints,
        hostPoints: gameState.hostPoints,
        completedNumbers: Array.from(completedNumbers),
        gridLayout: gridLayout,
        actionHistory: actionHistory,
        undoneActions: undoneActions
    };
    
    localStorage.setItem('eatOrFeedGameState', JSON.stringify(stateToSave));
    console.log('Game state saved to localStorage:', stateToSave);
}

// Clear game state from localStorage
function clearGameState() {
    localStorage.removeItem('eatOrFeedGameState');
    console.log('Game state cleared from localStorage');
}

// Help game state
let selectedHelpType = null;
let helpCurrentPlayer = null;
let helpTimeLeft = 0;
let helpTimer = null;

// Challenge game state
let challengeCurrentPlayer = null;
let challengeTimeLeft = 0;
let challengeTimer = null;

// Super game state
let superGameCurrentPlayer = null;
let superGameTimeLeft = 0;
let superGameTimer = null;

// Display window reference
let displayWindow = null;

// Pool of Georgian help texts that will be randomly assigned to helpers
const helpTextPool = [
    "ულუფის განახევრება",
    "ულუფის მოწინააღმდეგეზე გადაცემა", 
    "ცოტნეს ან გუნდიშას დახმარება"
];

// Help texts for different help types (will be randomly assigned)
let helpTexts = {
    onion: "This is the onion help text. It provides general guidance and tips for the game. You can use this help to understand the basic mechanics and strategies.",
    salty: "This is the salty help text. It contains advanced tips and tricks that can help you improve your gameplay and score more points.",
    tomato: "This is the tomato help text. It offers special strategies and secret techniques that experienced players use to maximize their success rate."
};

// Challenge text
let challengeText = "This is a special challenge! Complete this task within the time limit to earn bonus points. The challenge requires skill, strategy, and quick thinking. Good luck!";

// Food mapping (numbers 1-8 to foods) - will be loaded from JSON
let foodMapping = {
    1: '🍎',  // Guest side
    2: '🍕',  // Guest side
    3: '🍔',  // Guest side
    4: '🥗',  // Guest side
    5: '🥪',  // Host side
    6: '🌮',  // Host side
    7: '🌭',  // Host side
    8: '🥙'   // Host side
};

// Game data from JSON
let gameData = null;

// Sound functions
function updateStartButtonState() {
    // Update main game start button
    if (selectedPlayer) {
        startBtn.disabled = false;
    } else {
        startBtn.disabled = true;
    }
    
    // Update help game start button
    if (helpCurrentPlayer) {
        helpStartBtn.disabled = false;
    } else {
        helpStartBtn.disabled = true;
    }
    
    // Update challenge game start button
    if (challengeCurrentPlayer) {
        challengeStartBtn.disabled = false;
    } else {
        challengeStartBtn.disabled = true;
    }
    
    // Update super game start button
    if (superGameCurrentPlayer) {
        superGameStartBtn.disabled = false;
    } else {
        superGameStartBtn.disabled = true;
    }
}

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

// DOM elements
const guestNameInput = document.getElementById('guest-name');
const hostNameInput = document.getElementById('host-name');
const guestPointsInput = document.getElementById('guest-points');
const hostPointsInput = document.getElementById('host-points');
const gridSquares = document.querySelectorAll('.grid-square');
const foodIcons = document.querySelectorAll('#guest-food-icons .food-icon:not(.visual-only), #host-food-icons .food-icon:not(.visual-only)');
const newGameBtn = document.getElementById('new-game-btn');
const backBtn = document.getElementById('back-btn');
const redoBtn = document.getElementById('redo-btn');

// Game interface elements
const gameInterface = document.getElementById('game-interface');
const gridContainer = document.getElementById('grid-container');
const selectedNumberDisplay = document.getElementById('selected-number');
const selectedFoodDisplay = document.getElementById('selected-food');
// Timer display removed - using timer input only
const timerInput = document.getElementById('timer-input');
const timerDisplay = document.getElementById('timer-display');
const guestBtn = document.getElementById('guest-btn');
const hostBtn = document.getElementById('host-btn');
const startBtn = document.getElementById('start-btn');
const successBtn = document.getElementById('success-btn');
const failBtn = document.getElementById('fail-btn');
const helpActionBtn = document.getElementById('help-action-btn');
const closeBtn = document.getElementById('close-btn');
const helpInterface = document.getElementById('help-interface');
const helpCloseBtn = document.getElementById('help-close-btn');
const helpImageDisplay = document.getElementById('help-image-display');
const helpTextDisplay = document.getElementById('help-text-display');
const helpGuestBtn = document.getElementById('help-guest-btn');
const helpHostBtn = document.getElementById('help-host-btn');
const helpTimerInput = document.getElementById('help-timer-input');
const helpStartBtn = document.getElementById('help-start-btn');
const helpSuccessBtn = document.getElementById('help-success-btn');
const helpFailBtn = document.getElementById('help-fail-btn');
const helpTimerDisplay = document.getElementById('help-timer-display');

// Challenge interface elements
const challengeInterface = document.getElementById('challenge-interface');
const challengeCloseBtn = document.getElementById('challenge-close-btn');
const challengeSymbolDisplay = document.getElementById('challenge-symbol-display');
const challengeTextDisplay = document.getElementById('challenge-text-display');
const challengeGuestBtn = document.getElementById('challenge-guest-btn');
const challengeHostBtn = document.getElementById('challenge-host-btn');
const challengeTimerInput = document.getElementById('challenge-timer-input');
const challengeStartBtn = document.getElementById('challenge-start-btn');
const challengeSuccessBtn = document.getElementById('challenge-success-btn');
const challengeFailBtn = document.getElementById('challenge-fail-btn');
const challengeTimerDisplay = document.getElementById('challenge-timer-display');

// Super game interface elements
const superGameInterface = document.getElementById('super-game-interface');
const superGameCloseBtn = document.getElementById('super-game-close-btn');
const superGameTitle = document.querySelector('.super-game-title');
const superGameFoodDisplay = document.getElementById('super-game-food-display');
const superGameGuestBtn = document.getElementById('super-game-guest-btn');
const superGameHostBtn = document.getElementById('super-game-host-btn');
const superGameTimerInput = document.getElementById('super-game-timer-input');
const superGameStartBtn = document.getElementById('super-game-start-btn');
const superGameSuccessBtn = document.getElementById('super-game-success-btn');
const superGameFailBtn = document.getElementById('super-game-fail-btn');
const superGameTimerDisplay = document.getElementById('super-game-timer-display');
const superGameSuccessPointsInput = document.getElementById('super-game-success-points');
const superGameFailPointsInput = document.getElementById('super-game-fail-points');

// Display button
const displayBtn = document.getElementById('display-btn');

// Open foods button
const openFoodsBtn = document.getElementById('open-foods-btn');

// Admin button
const adminBtn = document.getElementById('admin-btn');

// Super game button
const superGameBtn = document.getElementById('super-game-btn');

// End game button and modal elements
const endGameBtn = document.getElementById('end-game-btn');
const endGameModal = document.getElementById('end-game-modal');
const winnerName = document.getElementById('winner-name');
const winnerAmount = document.getElementById('winner-amount');
const closeEndGameBtn = document.getElementById('close-end-game-btn');

// Initialize the game
document.addEventListener('DOMContentLoaded', async function() {
    await loadGameData(); // Load game data from JSON first
    loadGameState(); // Load saved state
    initializeGame();
    updateBackButton(); // Initialize back button state
    
    // Listen for admin panel updates
    window.addEventListener('message', function(event) {
        if (event.data && event.data.type === 'adminDataUpdated') {
            console.log('Admin data updated, refreshing game...');
            
            // If we have the updated data directly, use it
            if (event.data.data) {
                gameData = event.data.data;
                console.log('Using updated data from admin panel:', gameData);
            }
            
            loadGameData().then(() => {
                updateFoodIcons();
                updateGridDisplay();
                console.log('Game display updated with new data');
            });
        }
    });
});

function initializeGame() {
    // Add event listeners for name inputs
    guestNameInput.addEventListener('input', function() {
        gameState.guestName = this.value;
        updatePlayerDisplay('guest');
        updateDisplayButtonState();
        updatePlayerButtonTexts(); // Update button texts with new name
        saveGameState();
        
        // Remove red border when user starts typing
        if (this.value.trim() !== '') {
            this.style.borderColor = '';
            this.style.borderWidth = '';
        }
    });
    
    hostNameInput.addEventListener('input', function() {
        gameState.hostName = this.value;
        updatePlayerDisplay('host');
        updateDisplayButtonState();
        updatePlayerButtonTexts(); // Update button texts with new name
        saveGameState();
        
        // Remove red border when user starts typing
        if (this.value.trim() !== '') {
            this.style.borderColor = '';
            this.style.borderWidth = '';
        }
    });
    
    // Add event listeners for points inputs
    guestPointsInput.addEventListener('input', function() {
        gameState.guestPoints = parseInt(this.value) || 0;
        saveGameState();
    });
    
    hostPointsInput.addEventListener('input', function() {
        gameState.hostPoints = parseInt(this.value) || 0;
        saveGameState();
    });
    
    // Add event listeners for grid squares
    gridSquares.forEach((square, index) => {
        square.addEventListener('click', function(e) {
            // Only handle click if not dragging and no drag-related classes
            if (!draggedElement && !this.classList.contains('dragging') && !this.classList.contains('drag-over')) {
                // Find the current index of this square
                const currentIndex = Array.from(gridSquares).indexOf(this);
                handleSquareClick(currentIndex);
            }
        });
        
        // Make squares draggable
        square.draggable = true;
        
        // Drag event listeners
        square.addEventListener('dragstart', function(e) {
            draggedElement = this;
            draggedIndex = index;
            this.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/html', this.outerHTML);
        });
        
        square.addEventListener('dragend', function(e) {
            // Remove all dragging-related classes from all squares
            gridSquares.forEach(sq => {
                sq.classList.remove('dragging', 'drag-over');
                sq.style.transform = '';
                sq.style.opacity = '';
                sq.style.pointerEvents = '';
            });
            
            // Clear drag state completely
            draggedElement = null;
            draggedIndex = null;
            
            // Force a small delay to ensure DOM is fully updated
            setTimeout(() => {
                gridSquares.forEach(sq => {
                    sq.style.pointerEvents = 'auto';
                });
            }, 100);
        });
        
        square.addEventListener('dragover', function(e) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            this.classList.add('drag-over');
        });
        
        square.addEventListener('dragleave', function(e) {
            this.classList.remove('drag-over');
        });
        
        square.addEventListener('drop', function(e) {
            e.preventDefault();
            
            // Clean up all dragging states
            gridSquares.forEach(sq => {
                sq.classList.remove('drag-over', 'dragging');
                sq.style.transform = '';
                sq.style.opacity = '';
                sq.style.pointerEvents = '';
            });
            
            if (draggedElement && draggedIndex !== index) {
                // Swap the items in the gridLayout array
                const temp = gridLayout[draggedIndex];
                gridLayout[draggedIndex] = gridLayout[index];
                gridLayout[index] = temp;
                
                // Clear completed numbers when swapping
                completedNumbers.clear();
                
                // Remove disabled class from all squares and foods
                gridSquares.forEach(sq => {
                    sq.classList.remove('disabled');
                });
                foodIcons.forEach(icon => {
                    icon.classList.remove('disabled');
                });
                
                // Update the display
                updateGridDisplay();
                
                // Send updated grid to display
                sendToDisplay('updateGrid', { gridLayout });
                
                // Save state after drag and drop
                saveGameState();
                
                // More aggressive cleanup for click events
                setTimeout(() => {
                    gridSquares.forEach(sq => {
                        sq.style.pointerEvents = 'auto';
                        sq.style.cursor = 'grab';
                    });
                    console.log('Items swapped. New layout:', gridLayout);
                }, 150);
            }
            
            // Always clear drag state
            draggedElement = null;
            draggedIndex = null;
        });
    });
    
    // Add event listeners for food icons
    foodIcons.forEach((icon, index) => {
        icon.addEventListener('click', function() {
            handleFoodIconClick(index);
        });
    });
    
    // Add event listener for new game button
    newGameBtn.addEventListener('click', function() {
        startNewGame();
    });
    
    // Add event listener for back button
    backBtn.addEventListener('click', function() {
        undoLastAction();
    });
    
    // Add event listener for redo button
    redoBtn.addEventListener('click', function() {
        redoLastUndoneAction();
    });
    
    // Add event listeners for game interface
    guestBtn.addEventListener('click', function() {
        selectPlayer('guest');
    });
    
    hostBtn.addEventListener('click', function() {
        selectPlayer('host');
    });
    
    startBtn.addEventListener('click', function() {
        startTimer();
    });
    
    successBtn.addEventListener('click', function() {
        // Send success sound to display
        sendToDisplay('success', {});
        handleGameResult(true);
    });
    
    failBtn.addEventListener('click', function() {
        // Send fail sound to display
        sendToDisplay('fail', {});
        handleGameResult(false);
    });
    
    helpActionBtn.addEventListener('click', function() {
        handleHelpAction();
    });
    
    closeBtn.addEventListener('click', function() {
        hideGameInterface();
    });
    
    helpCloseBtn.addEventListener('click', function() {
        hideHelpInterface();
    });
    
    // Help game controls
    helpGuestBtn.addEventListener('click', function() {
        selectHelpPlayer('guest');
    });
    
    helpHostBtn.addEventListener('click', function() {
        selectHelpPlayer('host');
    });
    
    helpStartBtn.addEventListener('click', function() {
        startHelpTimer();
    });
    
    helpSuccessBtn.addEventListener('click', function() {
        handleHelpResult(true);
    });
    
    helpFailBtn.addEventListener('click', function() {
        handleHelpResult(false);
    });
    
    // Challenge game controls
    challengeCloseBtn.addEventListener('click', function() {
        hideChallengeInterface();
    });
    
    challengeGuestBtn.addEventListener('click', function() {
        selectChallengePlayer('guest');
    });
    
    challengeHostBtn.addEventListener('click', function() {
        selectChallengePlayer('host');
    });
    
    challengeStartBtn.addEventListener('click', function() {
        startChallengeTimer();
    });
    
    challengeSuccessBtn.addEventListener('click', function() {
        handleChallengeResult(true);
    });
    
    challengeFailBtn.addEventListener('click', function() {
        handleChallengeResult(false);
    });
    
    // Super game controls
    superGameCloseBtn.addEventListener('click', function() {
        hideSuperGameInterface();
    });
    
    superGameGuestBtn.addEventListener('click', function() {
        selectSuperGamePlayer('guest');
    });
    
    superGameHostBtn.addEventListener('click', function() {
        selectSuperGamePlayer('host');
    });
    
    superGameStartBtn.addEventListener('click', function() {
        startSuperGameTimer();
    });
    
    superGameSuccessBtn.addEventListener('click', function() {
        handleSuperGameResult(true);
    });
    
    superGameFailBtn.addEventListener('click', function() {
        handleSuperGameResult(false);
    });
    
    // Display button
    displayBtn.addEventListener('click', function() {
        openDisplayWindow();
    });
    
    // Open foods button
    openFoodsBtn.addEventListener('click', function() {
        // Send message to display to reveal foods sequentially
        sendToDisplay('revealFoods', {});
    });
    
    // Update display button state based on names
    updateDisplayButtonState();
    
    // Admin button
    adminBtn.addEventListener('click', function() {
        openAdminPanel();
    });
    
    // Super game button
    superGameBtn.addEventListener('click', function() {
        showSuperGameInterface();
    });
    
    // End game button
    endGameBtn.addEventListener('click', function() {
        // Show confirmation alert
        const confirmed = confirm('Are you sure you want to end the game? This will show the final results.');
        if (confirmed) {
            showEndGameModal();
        }
    });
    
    // Close end game modal button
    closeEndGameBtn.addEventListener('click', function() {
        hideEndGameModal();
    });
    
    // Close modal when clicking outside
    endGameModal.addEventListener('click', function(e) {
        if (e.target === endGameModal) {
            hideEndGameModal();
        }
    });
    
    // Initialize grid with current layout
    updateGridDisplay();
    
    // Update player button texts with current names
    updatePlayerButtonTexts();
    
    // Enable display communication
    enableDisplayCommunication();
    
    console.log('Game initialized!');
}

function handleSquareClick(squareIndex) {
    const square = gridSquares[squareIndex];
    const content = gridLayout[squareIndex];
    
    console.log(`Clicked square ${squareIndex}, content: ${content}`);
    
    // Handle number squares (1-8) that aren't completed
    if (typeof content === 'number' && content >= 1 && content <= 8 && !completedNumbers.has(content)) {
        selectedNumber = content;
        lastSelectedNumberForHelp = content; // Store for help display
        showGameInterface();
        updateGameInterface();
    }
    // Handle help items
    else if (content === 'help') {
        const helpType = square.getAttribute('data-help-type');
        console.log(`Help clicked, type: ${helpType}`);
        if (helpType) {
            showHelpInterface(helpType);
        }
    }
    // Handle challenge items
    else if (content === 'challenge') {
        console.log('Challenge clicked');
        showChallengeInterface();
    }
}

function restoreSquareContent(square, index) {
    // Restore content based on current grid layout
    const content = gridLayout[index];
    square.classList.remove('help-item', 'challenge-item');
    square.innerHTML = ''; // Clear any existing content
    
    if (typeof content === 'number') {
        square.textContent = content.toString();
    } else if (content === 'help') {
        // Get the help type from data attribute and restore the image
        const helpType = square.getAttribute('data-help-type');
        if (helpType) {
            square.innerHTML = `<img src="images/${helpType}.png" alt="${helpType}" class="help-image">`;
        }
        square.classList.add('help-item');
    } else if (content === 'challenge') {
        square.textContent = 'ჩ';
        square.classList.add('challenge-item');
    }
}

function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

function startNewGame() {
    // Start with numbers 1-8 in order
    gridLayout = [1, 2, 3, 4, 5, 6, 7, 8];
    
    // Create array of special items to insert
    const specialItems = ['help', 'help', 'help', 'challenge'];
    
    // Randomly insert special items between numbers
    specialItems.forEach(item => {
        // Insert at random position (0 to current length)
        const randomPosition = Math.floor(Math.random() * (gridLayout.length + 1));
        gridLayout.splice(randomPosition, 0, item);
    });
    
    // Reset game state
    gameState.selectedSquares = [];
    gameState.currentPlayer = 'guest';
    // Keep existing names: gameState.guestName and gameState.hostName
    gameState.guestPoints = 0;
    gameState.hostPoints = 0;
    
    // Reset completed numbers and disabled states
    completedNumbers.clear();
    resetCompletedNumbers();
    
    // Clear action history and undone actions, update buttons
    actionHistory = [];
    undoneActions = [];
    updateBackButton();
    
    // Update inputs (keep names, reset only points)
    guestPointsInput.value = 0;
    hostPointsInput.value = 0;
    
    // Keep existing names - don't clear them on new game
    
    // Update display button state
    updateDisplayButtonState();
    
    // Update grid display
    updateGridDisplay();
    updateGameDisplay();
    
    // Randomize food order
    randomizeFoodOrder();
    
    // Randomly assign help texts to helpers
    updateHelpTexts();
    
    // Clear saved state
    clearGameState();
    
    // Hide foods in display when starting new game
    sendToDisplay('hideFoods', {});
    
    console.log('New game started with layout:', gridLayout);
}

function updateGridDisplay() {
    gridSquares.forEach((square, index) => {
        square.classList.remove('selected', 'help-item', 'challenge-item');
        
        // Preserve data attributes for help items
        const content = gridLayout[index];
        if (content === 'help') {
            // Find which help type this should be based on position in shuffled layout
            const helpTypes = ['onion', 'salty', 'tomato'];
            const helpIndex = gridLayout.slice(0, index + 1).filter(item => item === 'help').length - 1;
            if (helpIndex >= 0 && helpIndex < helpTypes.length) {
                square.setAttribute('data-help-type', helpTypes[helpIndex]);
            }
        }
        
        restoreSquareContent(square, index);
    });
}

function handleFoodIconClick(iconIndex) {
    console.log(`Food icon ${iconIndex} clicked by ${gameState.currentPlayer}`);
    
    // Add some visual feedback
    const icon = foodIcons[iconIndex];
    icon.style.transform = 'scale(0.95)';
    setTimeout(() => {
        icon.style.transform = 'scale(1)';
    }, 150);
    
    // You can add game logic here for food selection
}

function updatePlayerDisplay(player) {
    const playerName = player === 'guest' ? gameState.guestName : gameState.hostName;
    
    if (playerName) {
        const nameInput = document.getElementById(player === 'guest' ? 'guest-name' : 'host-name');
        nameInput.style.fontWeight = 'bold';
    }
}

// Function to update player button texts with actual names
function updatePlayerButtonTexts() {
    const guestName = gameState.guestName || 'Guest';
    const hostName = gameState.hostName || 'Host';
    
    // Update all guest buttons
    const guestButtons = [
        document.getElementById('guest-btn'),
        document.getElementById('help-guest-btn'),
        document.getElementById('challenge-guest-btn'),
        document.getElementById('super-game-guest-btn')
    ];
    
    // Update all host buttons
    const hostButtons = [
        document.getElementById('host-btn'),
        document.getElementById('help-host-btn'),
        document.getElementById('challenge-host-btn'),
        document.getElementById('super-game-host-btn')
    ];
    
    guestButtons.forEach(btn => {
        if (btn) btn.textContent = guestName;
    });
    
    hostButtons.forEach(btn => {
        if (btn) btn.textContent = hostName;
    });
}


// Utility functions
function resetGame() {
    startNewGame();
}

// Game interface functions
function showGameInterface() {
    // Hide all grid squares (numbers, help, challenge)
    gridSquares.forEach(square => {
        square.style.display = 'none';
    });
    // Show game interface (it spans the entire grid)
    gameInterface.style.display = 'flex';
    // Show help button immediately when number is selected
    helpActionBtn.style.display = 'inline-block';
    // Update player button texts with current names
    updatePlayerButtonTexts();
    
    // Reset player selection and update start button state
    selectedPlayer = null;
    updateStartButtonState();
}

function hideGameInterface() {
    // Hide game interface
    gameInterface.style.display = 'none';
    // Show all grid squares
    gridSquares.forEach(square => {
        square.style.display = 'flex';
    });
    selectedNumber = null;
    selectedPlayer = null;
    isGameActive = false;
    resetGameState();
}

function updateGameInterface() {
    if (selectedNumber) {
        selectedNumberDisplay.textContent = selectedNumber;
        const foodImagePath = foodMapping[selectedNumber];
        if (foodImagePath) {
            selectedFoodDisplay.innerHTML = `<img src="${foodImagePath}" alt="Food" style="width: 100px; height: 100px; object-fit: contain; border-radius: 8px;">`;
        } else {
            selectedFoodDisplay.textContent = '🍎'; // fallback
        }
        // Timer display removed - using timer input only
    }
}

function selectPlayer(player) {
    selectedPlayer = player;
    guestBtn.classList.toggle('selected', player === 'guest');
    hostBtn.classList.toggle('selected', player === 'host');
    updateStartButtonState();
}

function startTimer() {
    if (!selectedPlayer) {
        return;
    }
    
    // Clear any existing timer before starting a new one
    if (gameTimer) {
        clearInterval(gameTimer);
        gameTimer = null;
    }
    
    // Parse timer input
    const timeInput = timerInput.value;
    const [minutes, seconds] = timeInput.split(':').map(Number);
    gameTimeLeft = minutes * 60 + seconds;
    
    isGameActive = true;
    startBtn.style.display = 'none';
    successBtn.style.display = 'inline-block';
    failBtn.style.display = 'inline-block';
    helpActionBtn.style.display = 'none';
    timerInput.style.display = 'none';
    timerDisplay.style.display = 'block';
    
    // Update timer display immediately
    timerDisplay.textContent = formatTime(gameTimeLeft);
    
    gameTimer = setInterval(() => {
        gameTimeLeft--;
        timerDisplay.textContent = formatTime(gameTimeLeft);
        
        // Beep every second when time is 10 seconds or less (only if display is not open)
        if (gameTimeLeft <= 10 && gameTimeLeft > 0 && (!displayWindow || displayWindow.closed)) {
            playBeepSound();
        }
        
        if (gameTimeLeft <= 0) {
            clearInterval(gameTimer);
            handleGameResult(false); // Auto-fail when time runs out
        }
    }, 1000);
}


function handleGameResult(success) {
    clearInterval(gameTimer);
    
    // Play appropriate sound
    if (success) {
        // Send success sound to display
        sendToDisplay('success', {});
    } else {
        // Send fail sound to display
        sendToDisplay('fail', {});
    }
    
    const points = success ? 150 : -100; // 150 for success, -100 for fail
    
    // Record action for back button
    recordAction({
        type: 'number',
        number: selectedNumber,
        player: selectedPlayer,
        success: success,
        points: points,
        previousGuestPoints: gameState.guestPoints,
        previousHostPoints: gameState.hostPoints
    });
    
    if (selectedPlayer === 'guest') {
        gameState.guestPoints += points;
        guestPointsInput.value = gameState.guestPoints;
    } else {
        gameState.hostPoints += points;
        hostPointsInput.value = gameState.hostPoints;
    }
    
    // Mark this number as completed
    completedNumbers.add(selectedNumber);
    
    // Disable the completed number and its associated food
    disableCompletedNumber(selectedNumber);
    
    // Show result display
    showResultDisplay(success, points);
    
    // Update back button state
    updateBackButton();
}

function handleHelpAction() {
    // Record action for back button
    recordAction({
        type: 'help',
        number: selectedNumber,
        previousGuestPoints: gameState.guestPoints,
        previousHostPoints: gameState.hostPoints
    });
    
    // Clear any running timer
    if (gameTimer) {
        clearInterval(gameTimer);
        gameTimer = null;
    }
    
    // Reveal the food when help is used (same as when timer starts)
    if (selectedNumber && gameData && gameData.numberMapping) {
        const foodId = gameData.numberMapping[selectedNumber];
        if (foodId) {
            // Send reveal food message to display
            sendToDisplay('revealFood', {
                foodId: foodId,
                number: selectedNumber
            });
        }
    }
    
    // Disable the selected number and its food
    completedNumbers.add(selectedNumber);
    disableCompletedNumber(selectedNumber);
    
    // Hide the game interface and return to grid selection
    hideGameInterface();
    
    // Save game state
    saveGameState();
    
    // Send disabled items update to display
    sendDisabledItemsToDisplay();
    
    // Update back button state
    updateBackButton();
    
    console.log(`Used help action for number ${selectedNumber}`);
}

function showResultDisplay(success, points) {
    // Show simple result in control panel
    const resultText = success ? `+${points}` : `${points}`;
    selectedNumberDisplay.textContent = resultText;
    
    // Send result to display
    sendToDisplay('showResult', {
        success: success,
        points: points,
        gameType: 'number'
    });
    
    // Hide after 3 seconds
    setTimeout(() => {
        hideGameInterface();
    }, 3000);
}

function recordAction(action) {
    actionHistory.push(action);
    // Clear undone actions when a new action is performed
    undoneActions = [];
    console.log('Action recorded:', action);
}

function updateBackButton() {
    if (actionHistory.length > 0) {
        backBtn.classList.add('enabled');
    } else {
        backBtn.classList.remove('enabled');
    }
    
    if (undoneActions.length > 0) {
        redoBtn.classList.add('enabled');
    } else {
        redoBtn.classList.remove('enabled');
    }
}

function undoLastAction() {
    if (actionHistory.length === 0) {
        console.log('No actions to undo');
        return;
    }
    
    const lastAction = actionHistory.pop();
    // Store the undone action for redo
    undoneActions.push(lastAction);
    console.log('Undoing action:', lastAction);
    
    // Restore points
    gameState.guestPoints = lastAction.previousGuestPoints;
    gameState.hostPoints = lastAction.previousHostPoints;
    guestPointsInput.value = gameState.guestPoints;
    hostPointsInput.value = gameState.hostPoints;
    
    // Re-enable the item based on type
    if (lastAction.type === 'number') {
        // Remove from completed numbers
        completedNumbers.delete(lastAction.number);
        
        // Re-enable the grid square
        gridSquares.forEach((square, index) => {
            if (gridLayout[index] === lastAction.number) {
                square.classList.remove('disabled');
                square.style.pointerEvents = 'auto';
                square.style.cursor = 'grab';
            }
        });
        
        // Re-enable the associated food on both sides
        const allFoodIcons = document.querySelectorAll('#guest-food-icons .food-icon, #host-food-icons .food-icon');
        allFoodIcons.forEach((icon) => {
            const iconNumber = parseInt(icon.getAttribute('data-number'));
            if (iconNumber === lastAction.number) {
                icon.classList.remove('disabled');
                icon.style.pointerEvents = 'auto';
                icon.style.cursor = 'pointer';
            }
        });
        
    } else if (lastAction.type === 'help') {
        // Check if this is a help action (disabling a number) or help square selection
        if (lastAction.number) {
            // This is a help action - re-enable the number and its food
            completedNumbers.delete(lastAction.number);
            
            // Re-enable the grid square
            gridSquares.forEach((square, index) => {
                if (gridLayout[index] === lastAction.number) {
                    square.classList.remove('disabled');
                    square.style.pointerEvents = 'auto';
                    square.style.cursor = 'grab';
                }
            });
            
            // Re-enable the associated food on both sides
            const allFoodIcons = document.querySelectorAll('#guest-food-icons .food-icon, #host-food-icons .food-icon');
            allFoodIcons.forEach((icon) => {
                const iconNumber = parseInt(icon.getAttribute('data-number'));
                if (iconNumber === lastAction.number) {
                    icon.classList.remove('disabled');
                    icon.style.pointerEvents = 'auto';
                    icon.style.cursor = 'pointer';
                }
            });
        } else {
            // This is a help square selection - re-enable all help squares of this type
            gridSquares.forEach((square, index) => {
                if (gridLayout[index] === 'help' && square.dataset.helpType === lastAction.helpType) {
                    square.classList.remove('disabled');
                    square.style.pointerEvents = 'auto';
                    square.style.cursor = 'grab';
                }
            });
        }
        
    } else if (lastAction.type === 'challenge') {
        // Re-enable all challenge squares
        gridSquares.forEach((square, index) => {
            if (gridLayout[index] === 'challenge') {
                square.classList.remove('disabled');
                square.style.pointerEvents = 'auto';
                square.style.cursor = 'grab';
            }
        });
    } else if (lastAction.type === 'superGame') {
        // Super game doesn't disable any squares, just restore points
        // Points are already restored in the main undo logic above
        // No additional action needed
    }
    
    // Update back button state
    updateBackButton();
    
    // Save game state
    saveGameState();
    
    // Send disabled items update to display
    sendDisabledItemsToDisplay();
    
    console.log(`Undid ${lastAction.type} action: ${lastAction.success ? 'Success' : 'Fail'} for ${lastAction.player}`);
}

function redoLastUndoneAction() {
    if (undoneActions.length === 0) {
        console.log('No actions to redo');
        return;
    }
    
    const actionToRedo = undoneActions.pop();
    console.log('Redoing action:', actionToRedo);
    
    // Re-apply the action
    if (actionToRedo.type === 'number') {
        // Re-disable the number
        completedNumbers.add(actionToRedo.number);
        
        // Re-disable the grid square
        gridSquares.forEach((square, index) => {
            if (gridLayout[index] === actionToRedo.number) {
                square.classList.add('disabled');
                square.style.pointerEvents = 'none';
                square.style.cursor = 'not-allowed';
            }
        });
        
        // Re-disable the associated food on both sides
        const foodIcon = foodMapping[actionToRedo.number];
        if (foodIcon) {
            foodIcons.forEach(icon => {
                if (icon.textContent === foodIcon) {
                    icon.classList.add('disabled');
                    icon.style.pointerEvents = 'none';
                    icon.style.cursor = 'not-allowed';
                }
            });
        }
        
    } else if (actionToRedo.type === 'help') {
        // Check if this is a help action (disabling a number) or help square selection
        if (actionToRedo.number) {
            // This is a help action - re-disable the number and its food
            completedNumbers.add(actionToRedo.number);
            
            // Re-disable the grid square
            gridSquares.forEach((square, index) => {
                if (gridLayout[index] === actionToRedo.number) {
                    square.classList.add('disabled');
                    square.style.pointerEvents = 'none';
                    square.style.cursor = 'not-allowed';
                }
            });
            
            // Re-disable the associated food on both sides
            const foodIcon = foodMapping[actionToRedo.number];
            if (foodIcon) {
                foodIcons.forEach(icon => {
                    if (icon.textContent === foodIcon) {
                        icon.classList.add('disabled');
                        icon.style.pointerEvents = 'none';
                        icon.style.cursor = 'not-allowed';
                    }
                });
            }
        } else {
            // This is a help square selection - re-disable all help squares of this type
            gridSquares.forEach((square, index) => {
                if (gridLayout[index] === 'help' && square.dataset.helpType === actionToRedo.helpType) {
                    square.classList.add('disabled');
                    square.style.pointerEvents = 'none';
                    square.style.cursor = 'not-allowed';
                }
            });
        }
        
    } else if (actionToRedo.type === 'challenge') {
        // Re-disable all challenge squares
        gridSquares.forEach((square, index) => {
            if (gridLayout[index] === 'challenge') {
                square.classList.add('disabled');
                square.style.pointerEvents = 'none';
                square.style.cursor = 'not-allowed';
            }
        });
    }
    
    // Restore the points (re-apply the action)
    // Calculate the new points based on the action
    if (actionToRedo.player === 'guest') {
        // Add the points change to the previous state
        gameState.guestPoints = actionToRedo.previousGuestPoints + actionToRedo.points;
        guestPointsInput.value = gameState.guestPoints;
    } else if (actionToRedo.player === 'host') {
        // Add the points change to the previous state
        gameState.hostPoints = actionToRedo.previousHostPoints + actionToRedo.points;
        hostPointsInput.value = gameState.hostPoints;
    }
    
    // Special handling for super game which sets points directly
    if (actionToRedo.type === 'superGame' && actionToRedo.newPoints !== undefined) {
        if (actionToRedo.player === 'guest') {
            gameState.guestPoints = actionToRedo.newPoints;
            guestPointsInput.value = gameState.guestPoints;
        } else {
            gameState.hostPoints = actionToRedo.newPoints;
            hostPointsInput.value = gameState.hostPoints;
        }
    }
    
    // Move the action back to action history
    actionHistory.push(actionToRedo);
    
    // Update button states
    updateBackButton();
    
    // Save game state
    saveGameState();
    
    // Send disabled items update to display
    sendDisabledItemsToDisplay();
    
    console.log(`Redid ${actionToRedo.type} action: ${actionToRedo.success ? 'Success' : 'Fail'} for ${actionToRedo.player}`);
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function resetGameState() {
    guestBtn.classList.remove('selected');
    hostBtn.classList.remove('selected');
    startBtn.style.display = 'inline-block';
    successBtn.style.display = 'none';
    failBtn.style.display = 'none';
    helpActionBtn.style.display = 'none';
    timerInput.style.display = 'block';
    timerDisplay.style.display = 'none';
    timerInput.value = '3:00';
    gameTimeLeft = 180;
}

function disableCompletedNumber(number) {
    // Disable the number in the grid (find current position)
    gridSquares.forEach((square, index) => {
        if (gridLayout[index] === number) {
            square.classList.add('disabled');
        }
    });
    
    // Disable the associated food on both sides (new image-based system)
    const foodId = gameData.numberMapping[number];
    if (foodId) {
        // Find and disable the food icon by data-number attribute
        const allFoodIcons = document.querySelectorAll('#guest-food-icons .food-icon, #host-food-icons .food-icon');
        
        allFoodIcons.forEach((icon) => {
            const iconNumber = parseInt(icon.getAttribute('data-number'));
            if (iconNumber === number) {
                icon.classList.add('disabled');
            }
        });
    }
}

function resetCompletedNumbers() {
    // Reset completed numbers when starting a new game
    completedNumbers.clear();
    
    // Remove disabled class from all squares and foods
    gridSquares.forEach(square => {
        square.classList.remove('disabled');
    });
    foodIcons.forEach(icon => {
        icon.classList.remove('disabled');
    });
}

// Help interface functions
function showHelpInterface(helpType) {
    // Set the selected help type
    selectedHelpType = helpType;
    
    // Reset help game state
    helpCurrentPlayer = null;
    helpTimeLeft = 0;
    if (helpTimer) {
        clearInterval(helpTimer);
        helpTimer = null;
    }
    
    // Hide all grid squares
    gridSquares.forEach(square => {
        square.style.display = 'none';
    });
    
    // Show help image and text
    helpImageDisplay.innerHTML = `<img src="images/${helpType}.png" alt="${helpType}">`;
    helpTextDisplay.textContent = helpTexts[helpType];
    
    // Reset help interface controls
    helpGuestBtn.classList.remove('selected');
    helpHostBtn.classList.remove('selected');
    helpStartBtn.style.display = 'block';
    helpSuccessBtn.style.display = 'none';
    helpFailBtn.style.display = 'none';
    helpTimerDisplay.style.display = 'none';
    helpTimerInput.style.display = 'block';
    
    // Update player button texts with current names
    updatePlayerButtonTexts();
    
    // Reset player selection and update start button state
    helpCurrentPlayer = null;
    updateStartButtonState();
    
    // Show help interface
    helpInterface.style.display = 'flex';
}

function hideHelpInterface() {
    // Clear help timer if running
    if (helpTimer) {
        clearInterval(helpTimer);
        helpTimer = null;
    }
    
    // Hide help interface
    helpInterface.style.display = 'none';
    
    // Show all grid squares
    gridSquares.forEach(square => {
        square.style.display = 'flex';
    });
}

// Help game functions
function selectHelpPlayer(player) {
    helpCurrentPlayer = player;
    
    // Update button styles
    helpGuestBtn.classList.remove('selected');
    helpHostBtn.classList.remove('selected');
    
    if (player === 'guest') {
        helpGuestBtn.classList.add('selected');
    } else {
        helpHostBtn.classList.add('selected');
    }
    
    updateStartButtonState();
}

function startHelpTimer() {
    if (!helpCurrentPlayer) {
        return;
    }
    
    // Parse timer input (format: "3:00" or "3")
    const timerText = helpTimerInput.value;
    let inputMinutes = 3; // default
    
    if (timerText.includes(':')) {
        const parts = timerText.split(':');
        inputMinutes = parseInt(parts[0]);
        const inputSeconds = parseInt(parts[1]) || 0;
        helpTimeLeft = inputMinutes * 60 + inputSeconds;
    } else {
        inputMinutes = parseInt(timerText) || 3;
        helpTimeLeft = inputMinutes * 60;
    }
    
    // Hide start button and timer input, show timer display and action buttons
    helpStartBtn.style.display = 'none';
    helpTimerInput.style.display = 'none';
    helpTimerDisplay.style.display = 'block';
    helpSuccessBtn.style.display = 'inline-block';
    helpFailBtn.style.display = 'inline-block';
    
    // Start the timer
    helpTimer = setInterval(() => {
        helpTimeLeft--;
        
        const displayMinutes = Math.floor(helpTimeLeft / 60);
        const displaySeconds = helpTimeLeft % 60;
        helpTimerDisplay.textContent = `${displayMinutes}:${displaySeconds.toString().padStart(2, '0')}`;
        
        // Beep every second when time is 10 seconds or less (only if display is not open)
        if (helpTimeLeft <= 10 && helpTimeLeft > 0 && (!displayWindow || displayWindow.closed)) {
            playBeepSound();
        }
        
        if (helpTimeLeft <= 0) {
            clearInterval(helpTimer);
            helpTimer = null;
            // Auto-fail if time runs out
            handleHelpResult(false);
        }
    }, 1000);
    
    // Update timer display immediately
    const initialMinutes = Math.floor(helpTimeLeft / 60);
    const initialSeconds = helpTimeLeft % 60;
    helpTimerDisplay.textContent = `${initialMinutes}:${initialSeconds.toString().padStart(2, '0')}`;
}

function handleHelpResult(success) {
    // Clear timer
    if (helpTimer) {
        clearInterval(helpTimer);
        helpTimer = null;
    }
    
    // Add or subtract points
    const points = success ? 150 : -100;
    
    // Record action for back button
    recordAction({
        type: 'help',
        helpType: selectedHelpType,
        player: helpCurrentPlayer,
        success: success,
        points: points,
        previousGuestPoints: gameState.guestPoints,
        previousHostPoints: gameState.hostPoints
    });
    
    if (helpCurrentPlayer === 'guest') {
        gameState.guestPoints += points;
        guestPointsInput.value = gameState.guestPoints;
    } else {
        gameState.hostPoints += points;
        hostPointsInput.value = gameState.hostPoints;
    }
    
    // Mark this help type as completed (disable all help squares of this type)
    disableCompletedHelp(selectedHelpType);
    
    // Show result display
    showHelpResultDisplay(success, points);
    
    // Send sound to display
    if (success) {
        sendToDisplay('success', {});
    } else {
        sendToDisplay('fail', {});
    }
    
    // Update back button state
    updateBackButton();
}

function showHelpResultDisplay(success, points) {
    // Show simple result in control panel
    const resultText = success ? `+${points}` : `${points}`;
    helpTextDisplay.textContent = resultText;
    
    // Send result to display
    sendToDisplay('showResult', {
        success: success,
        points: points,
        gameType: 'help'
    });
    
    // Hide after 3 seconds
    setTimeout(() => {
        hideHelpInterface();
    }, 3000);
}

function disableCompletedHelp(helpType) {
    console.log(`Disabling all help squares of type: ${helpType}`);
    
    // Find and disable all help squares of this type
    gridSquares.forEach((square, index) => {
        if (gridLayout[index] === 'help') {
            const squareHelpType = square.getAttribute('data-help-type');
            if (squareHelpType === helpType) {
                square.classList.add('disabled');
                console.log(`Disabled help square at index ${index} with type ${helpType}`);
            }
        }
    });
}

// Challenge interface functions
function showChallengeInterface() {
    // Reset challenge game state
    challengeCurrentPlayer = null;
    challengeTimeLeft = 0;
    if (challengeTimer) {
        clearInterval(challengeTimer);
        challengeTimer = null;
    }
    
    // Hide all grid squares
    gridSquares.forEach(square => {
        square.style.display = 'none';
    });
    
    // Show challenge symbol and text
    challengeSymbolDisplay.textContent = 'ჩ';
    challengeTextDisplay.textContent = challengeText;
    
    // Reset challenge interface controls
    challengeGuestBtn.classList.remove('selected');
    challengeHostBtn.classList.remove('selected');
    challengeStartBtn.style.display = 'block';
    challengeSuccessBtn.style.display = 'none';
    challengeFailBtn.style.display = 'none';
    challengeTimerDisplay.style.display = 'none';
    challengeTimerInput.style.display = 'block';
    
    // Update player button texts with current names
    updatePlayerButtonTexts();
    
    // Reset player selection and update start button state
    challengeCurrentPlayer = null;
    updateStartButtonState();
    
    // Show challenge interface
    challengeInterface.style.display = 'flex';
}

function hideChallengeInterface() {
    // Clear challenge timer if running
    if (challengeTimer) {
        clearInterval(challengeTimer);
        challengeTimer = null;
    }
    
    // Hide challenge interface
    challengeInterface.style.display = 'none';
    
    // Show all grid squares
    gridSquares.forEach(square => {
        square.style.display = 'flex';
    });
}

// Challenge game functions
function selectChallengePlayer(player) {
    challengeCurrentPlayer = player;
    
    // Update button styles
    challengeGuestBtn.classList.remove('selected');
    challengeHostBtn.classList.remove('selected');
    
    if (player === 'guest') {
        challengeGuestBtn.classList.add('selected');
    } else {
        challengeHostBtn.classList.add('selected');
    }
    
    updateStartButtonState();
}

function startChallengeTimer() {
    if (!challengeCurrentPlayer) {
        return;
    }
    
    // Parse timer input (format: "3:00" or "3")
    const timerText = challengeTimerInput.value;
    let inputMinutes = 3; // default
    
    if (timerText.includes(':')) {
        const parts = timerText.split(':');
        inputMinutes = parseInt(parts[0]);
        const inputSeconds = parseInt(parts[1]) || 0;
        challengeTimeLeft = inputMinutes * 60 + inputSeconds;
    } else {
        inputMinutes = parseInt(timerText) || 3;
        challengeTimeLeft = inputMinutes * 60;
    }
    
    // Hide start button and timer input, show timer display and action buttons
    challengeStartBtn.style.display = 'none';
    challengeTimerInput.style.display = 'none';
    challengeTimerDisplay.style.display = 'block';
    challengeSuccessBtn.style.display = 'inline-block';
    challengeFailBtn.style.display = 'inline-block';
    
    // Start the timer
    challengeTimer = setInterval(() => {
        challengeTimeLeft--;
        
        const displayMinutes = Math.floor(challengeTimeLeft / 60);
        const displaySeconds = challengeTimeLeft % 60;
        challengeTimerDisplay.textContent = `${displayMinutes}:${displaySeconds.toString().padStart(2, '0')}`;
        
        // Beep every second when time is 10 seconds or less (only if display is not open)
        if (challengeTimeLeft <= 10 && challengeTimeLeft > 0 && (!displayWindow || displayWindow.closed)) {
            playBeepSound();
        }
        
        if (challengeTimeLeft <= 0) {
            clearInterval(challengeTimer);
            challengeTimer = null;
            // Auto-fail if time runs out
            handleChallengeResult(false);
        }
    }, 1000);
    
    // Update timer display immediately
    const initialMinutes = Math.floor(challengeTimeLeft / 60);
    const initialSeconds = challengeTimeLeft % 60;
    challengeTimerDisplay.textContent = `${initialMinutes}:${initialSeconds.toString().padStart(2, '0')}`;
}

function handleChallengeResult(success) {
    // Clear timer
    if (challengeTimer) {
        clearInterval(challengeTimer);
        challengeTimer = null;
    }
    
    // Add or subtract points
    const points = success ? 150 : -100;
    
    // Record action for back button
    recordAction({
        type: 'challenge',
        player: challengeCurrentPlayer,
        success: success,
        points: points,
        previousGuestPoints: gameState.guestPoints,
        previousHostPoints: gameState.hostPoints
    });
    
    if (challengeCurrentPlayer === 'guest') {
        gameState.guestPoints += points;
        guestPointsInput.value = gameState.guestPoints;
    } else {
        gameState.hostPoints += points;
        hostPointsInput.value = gameState.hostPoints;
    }
    
    // Mark this challenge as completed (disable all challenge squares)
    disableCompletedChallenge();
    
    // Show result display
    showChallengeResultDisplay(success, points);
    
    // Send sound to display
    if (success) {
        sendToDisplay('success', {});
    } else {
        sendToDisplay('fail', {});
    }
    
    // Update back button state
    updateBackButton();
}

function showChallengeResultDisplay(success, points) {
    // Show simple result in control panel
    const resultText = success ? `+${points}` : `${points}`;
    challengeTextDisplay.textContent = resultText;
    
    // Send result to display
    sendToDisplay('showResult', {
        success: success,
        points: points,
        gameType: 'challenge'
    });
    
    // Hide after 3 seconds
    setTimeout(() => {
        hideChallengeInterface();
    }, 3000);
}

function disableCompletedChallenge() {
    // Find and disable all challenge squares
    gridSquares.forEach((square, index) => {
        if (gridLayout[index] === 'challenge') {
            square.classList.add('disabled');
        }
    });
}

// Super Game interface functions
function showSuperGameInterface() {
    // Reset super game state
    superGameCurrentPlayer = null;
    superGameTimeLeft = 0;
    if (superGameTimer) {
        clearInterval(superGameTimer);
        superGameTimer = null;
    }
    
    // Hide all grid squares
    gridSquares.forEach(square => {
        square.style.display = 'none';
    });
    
    // Display the selected super game food
    const superGameConfig = gameData?.superGame || { foodId: '' };
    console.log('Super game config loaded:', superGameConfig);
    console.log('Game data:', gameData);
    let selectedFood = null;
    
    if (superGameConfig.foodId) {
        selectedFood = gameData.foods.find(food => food.id === superGameConfig.foodId);
        if (selectedFood) {
            superGameFoodDisplay.innerHTML = `<img src="${selectedFood.imagePath}" alt="${selectedFood.name}" style="width: 150px; height: 150px; object-fit: contain; border-radius: 8px;">`;
        } else {
            superGameFoodDisplay.innerHTML = '';
        }
    } else {
        superGameFoodDisplay.innerHTML = '';
    }
    
    // Reset super game interface controls
    superGameGuestBtn.classList.remove('selected');
    superGameHostBtn.classList.remove('selected');
    superGameStartBtn.style.display = 'block';
    superGameSuccessBtn.style.display = 'none';
    superGameFailBtn.style.display = 'none';
    superGameTimerDisplay.style.display = 'none';
    superGameTimerInput.style.display = 'block';
    
    // Reset points input fields to 0
    superGameSuccessPointsInput.value = '0';
    superGameFailPointsInput.value = '0';
    
    // Update player button texts with current names
    updatePlayerButtonTexts();
    
    // Reset player selection and update start button state
    superGameCurrentPlayer = null;
    updateStartButtonState();
    
    // Show super game interface
    superGameInterface.style.display = 'flex';
    
    // Send to display
    console.log('Sending super game to display:', { foodId: superGameConfig.foodId, food: selectedFood });
    sendToDisplay('showSuperGame', {
        foodId: superGameConfig.foodId,
        food: selectedFood
    });
}

function hideSuperGameInterface() {
    // Clear super game timer if running
    if (superGameTimer) {
        clearInterval(superGameTimer);
        superGameTimer = null;
    }
    
    // Hide super game interface
    superGameInterface.style.display = 'none';
    
    // Show all grid squares
    gridSquares.forEach(square => {
        square.style.display = 'flex';
    });
    
    // Send to display
    sendToDisplay('hideGameInterface', {});
}

// Super game functions
function selectSuperGamePlayer(player) {
    superGameCurrentPlayer = player;
    
    // Update button styles
    superGameGuestBtn.classList.remove('selected');
    superGameHostBtn.classList.remove('selected');
    
    if (player === 'guest') {
        superGameGuestBtn.classList.add('selected');
    } else {
        superGameHostBtn.classList.add('selected');
    }
    
    updateStartButtonState();
}

function startSuperGameTimer() {
    if (!superGameCurrentPlayer) {
        return;
    }
    
    // Parse timer input (format: "3:00" or "3")
    const timerText = superGameTimerInput.value;
    let inputMinutes = 3; // default
    
    if (timerText.includes(':')) {
        const parts = timerText.split(':');
        inputMinutes = parseInt(parts[0]);
        const inputSeconds = parseInt(parts[1]) || 0;
        superGameTimeLeft = inputMinutes * 60 + inputSeconds;
    } else {
        inputMinutes = parseInt(timerText) || 3;
        superGameTimeLeft = inputMinutes * 60;
    }
    
    // Hide start button and timer input, show timer display and action buttons
    superGameStartBtn.style.display = 'none';
    superGameTimerInput.style.display = 'none';
    superGameTimerDisplay.style.display = 'block';
    superGameSuccessBtn.style.display = 'inline-block';
    superGameFailBtn.style.display = 'inline-block';
    
    // Start the timer
    superGameTimer = setInterval(() => {
        superGameTimeLeft--;
        
        const displayMinutes = Math.floor(superGameTimeLeft / 60);
        const displaySeconds = superGameTimeLeft % 60;
        superGameTimerDisplay.textContent = `${displayMinutes}:${displaySeconds.toString().padStart(2, '0')}`;
        
        // Beep every second when time is 10 seconds or less (only if display is not open)
        if (superGameTimeLeft <= 10 && superGameTimeLeft > 0 && (!displayWindow || displayWindow.closed)) {
            playBeepSound();
        }
        
        if (superGameTimeLeft <= 0) {
            clearInterval(superGameTimer);
            superGameTimer = null;
            // Auto-fail if time runs out
            handleSuperGameResult(false);
        }
    }, 1000);
    
    // Update timer display immediately
    const initialMinutes = Math.floor(superGameTimeLeft / 60);
    const initialSeconds = superGameTimeLeft % 60;
    superGameTimerDisplay.textContent = `${initialMinutes}:${initialSeconds.toString().padStart(2, '0')}`;
    
    // Send to display
    sendToDisplay('startTimer', {
        timeLeft: superGameTimeLeft,
        gameType: 'superGame'
    });
}

function handleSuperGameResult(success) {
    // Clear timer
    if (superGameTimer) {
        clearInterval(superGameTimer);
        superGameTimer = null;
    }
    
    // Get current points for the selected player
    const currentPoints = superGameCurrentPlayer === 'guest' ? gameState.guestPoints : gameState.hostPoints;
    console.log('Current points for', superGameCurrentPlayer, ':', currentPoints);
    
    let newPoints;
    let pointsChange;
    
    // Get points from input fields
    const successPoints = parseInt(superGameSuccessPointsInput.value) || 0;
    const failPoints = parseInt(superGameFailPointsInput.value) || 0;
    
    if (success) {
        // Set points to success points value
        newPoints = successPoints;
        pointsChange = newPoints - currentPoints;
        console.log('SUCCESS: Setting points to', successPoints, '(was', currentPoints, ', change:', pointsChange, ')');
    } else {
        // Set points to fail points value
        newPoints = failPoints;
        pointsChange = newPoints - currentPoints;
        console.log('FAIL: Setting points to', failPoints, '(was', currentPoints, ', change:', pointsChange, ')');
    }
    
    // Record action for back button
    recordAction({
        type: 'superGame',
        player: superGameCurrentPlayer,
        success: success,
        points: pointsChange,
        newPoints: newPoints,
        previousGuestPoints: gameState.guestPoints,
        previousHostPoints: gameState.hostPoints
    });
    
    // Update the points
    if (superGameCurrentPlayer === 'guest') {
        gameState.guestPoints = newPoints;
        guestPointsInput.value = gameState.guestPoints;
        console.log('Updated guest points to:', gameState.guestPoints);
    } else {
        gameState.hostPoints = newPoints;
        hostPointsInput.value = gameState.hostPoints;
        console.log('Updated host points to:', gameState.hostPoints);
    }
    
    // Show result display
    showSuperGameResultDisplay(success, pointsChange);
    
    // Send updated points to display
    sendToDisplay('updatePoints', {
        guestPoints: gameState.guestPoints,
        hostPoints: gameState.hostPoints
    });
    
    // Send sound to display
    if (success) {
        sendToDisplay('success', {});
    } else {
        sendToDisplay('fail', {});
    }
    
    // Update back button state
    updateBackButton();
    
    // Save game state
    saveGameState();
}

function showSuperGameResultDisplay(success, pointsChange) {
    // Send result to display
    sendToDisplay('showResult', {
        success: success,
        points: pointsChange,
        gameType: 'superGame'
    });
    
    // Hide after 3 seconds
    setTimeout(() => {
        hideSuperGameInterface();
    }, 3000);
}

// Admin Panel Functions
function openAdminPanel() {
    window.open('admin.html', '_blank');
}

// Display Window Functions
function updateDisplayButtonState() {
    // Check both the game state AND the actual input values
    const guestNameValue = guestNameInput.value.trim();
    const hostNameValue = hostNameInput.value.trim();
    const hasBothNames = guestNameValue !== '' && hostNameValue !== '';
    
    if (hasBothNames) {
        displayBtn.disabled = false;
        displayBtn.style.opacity = '1';
        displayBtn.style.cursor = 'pointer';
        displayBtn.title = 'Open Display Window';
        displayBtn.innerHTML = '📺 Open Display';
        
        // Remove red borders if they exist
        guestNameInput.style.borderColor = '';
        hostNameInput.style.borderColor = '';
    } else {
        displayBtn.disabled = true;
        displayBtn.style.opacity = '0.5';
        displayBtn.style.cursor = 'not-allowed';
        displayBtn.title = 'Please enter both Guest and Host names first';
        displayBtn.innerHTML = '📺 Enter Names First';
    }
}

function openDisplayWindow() {
    // Check if both names are entered in the actual input fields
    const guestNameValue = guestNameInput.value.trim();
    const hostNameValue = hostNameInput.value.trim();
    
    if (guestNameValue === '' || hostNameValue === '') {
        // Add red borders to empty name inputs
        if (guestNameValue === '') {
            guestNameInput.style.borderColor = 'rgb(255,0,0)';
            guestNameInput.style.borderWidth = '2px';
        }
        if (hostNameValue === '') {
            hostNameInput.style.borderColor = 'rgb(255,0,0)';
            hostNameInput.style.borderWidth = '2px';
        }
        
        alert('Please enter both Guest and Host names before opening the display window.');
        return;
    }
    
    if (displayWindow && !displayWindow.closed) {
        displayWindow.focus();
        return;
    }
    
    displayWindow = window.open('display.html', '_blank');
    
    if (displayWindow) {
        // Wait for display window to be ready
        const waitForDisplay = () => {
            if (displayWindow.document.readyState === 'complete') {
                // Send initial state to display
                setTimeout(() => {
                    sendToDisplay('updateNames', {
                        guestName: gameState.guestName,
                        hostName: gameState.hostName
                    });
                    
                    sendToDisplay('updatePoints', {
                        guestPoints: gameState.guestPoints,
                        hostPoints: gameState.hostPoints
                    });
                    
                    sendToDisplay('updateGrid', { gridLayout });
                    
                    // Send disabled items
                    const disabledNumbers = Array.from(completedNumbers);
                    const disabledHelps = [];
                    let disabledChallenge = false;
                    
                    // Check for disabled help items
                    gridSquares.forEach((square, index) => {
                        if (gridLayout[index] === 'help' && square.classList.contains('disabled')) {
                            const helpType = square.getAttribute('data-help-type');
                            if (helpType && !disabledHelps.includes(helpType)) {
                                disabledHelps.push(helpType);
                            }
                        }
                        if (gridLayout[index] === 'challenge' && square.classList.contains('disabled')) {
                            disabledChallenge = true;
                        }
                    });
                    
                    sendToDisplay('disableItems', {
                        disabledNumbers,
                        disabledHelps,
                        disabledChallenge
                    });
                    
                    // Sync food positions
                    syncFoodPositionsWithDisplay();
                }, 500); // Small delay to ensure display is ready
            } else {
                setTimeout(waitForDisplay, 100);
            }
        };
        
        waitForDisplay();
        
        // Listen for display window closing
        const checkClosed = setInterval(() => {
            if (displayWindow.closed) {
                clearInterval(checkClosed);
                displayWindow = null;
                console.log('Display window closed');
            }
        }, 1000);
    }
}

function sendToDisplay(type, data) {
    if (displayWindow && !displayWindow.closed) {
        displayWindow.postMessage({ type, ...data }, '*');
    }
}

// Store original functions before overriding
let originalShowGameInterface, originalHideGameInterface, originalShowHelpInterface, 
    originalHideHelpInterface, originalShowChallengeInterface, originalHideChallengeInterface,
    originalStartTimer, originalStartHelpTimer, originalStartChallengeTimer,
    originalHandleGameResult, originalHandleHelpResult, originalHandleChallengeResult;

// Store original functions
function storeOriginalFunctions() {
    originalShowGameInterface = showGameInterface;
    originalHideGameInterface = hideGameInterface;
    originalShowHelpInterface = showHelpInterface;
    originalHideHelpInterface = hideHelpInterface;
    originalShowChallengeInterface = showChallengeInterface;
    originalHideChallengeInterface = hideChallengeInterface;
    originalStartTimer = startTimer;
    originalStartHelpTimer = startHelpTimer;
    originalStartChallengeTimer = startChallengeTimer;
    originalHandleGameResult = handleGameResult;
    originalHandleHelpResult = handleHelpResult;
    originalHandleChallengeResult = handleChallengeResult;
}

// Override functions with display communication
function showGameInterfaceWithDisplay() {
    originalShowGameInterface();
    
    // Send to display
    if (selectedNumber && foodMapping[selectedNumber]) {
        // Find the food ID for this number
        const foodId = gameData.numberMapping[selectedNumber];
        sendToDisplay('showNumber', {
            number: selectedNumber,
            food: foodMapping[selectedNumber],
            foodId: foodId
        });
    }
}

function hideGameInterfaceWithDisplay() {
    originalHideGameInterface();
    
    // Send to display
    sendToDisplay('hideGameInterface', {});
}

function showHelpInterfaceWithDisplay(helpType) {
    originalShowHelpInterface(helpType);
    
    // Send to display
    sendToDisplay('showHelp', {
        helpType: helpType,
        helpText: helpTexts[helpType]
    });
}

function hideHelpInterfaceWithDisplay() {
    originalHideHelpInterface();
    
    // Send to display
    sendToDisplay('hideGameInterface', {});
}

function showChallengeInterfaceWithDisplay() {
    originalShowChallengeInterface();
    
    // Send to display
    sendToDisplay('showChallenge', {
        challengeText: challengeText
    });
}

function hideChallengeInterfaceWithDisplay() {
    originalHideChallengeInterface();
    
    // Send to display
    sendToDisplay('hideGameInterface', {});
}

function startTimerWithDisplay() {
    // Check if player is selected before starting timer
    if (!selectedPlayer) {
        alert('Please select a player first!');
        return;
    }
    
    // Clear any existing timer before starting a new one
    if (gameTimer) {
        clearInterval(gameTimer);
        gameTimer = null;
    }
    
    // Parse timer input
    const timeInput = timerInput.value;
    const [minutes, seconds] = timeInput.split(':').map(Number);
    gameTimeLeft = minutes * 60 + seconds;
    
    isGameActive = true;
    startBtn.style.display = 'none';
    successBtn.style.display = 'inline-block';
    failBtn.style.display = 'inline-block';
    helpActionBtn.style.display = 'none';
    timerInput.style.display = 'none';
    timerDisplay.style.display = 'block';
    
    // Update timer display immediately
    timerDisplay.textContent = formatTime(gameTimeLeft);
    
    gameTimer = setInterval(() => {
        gameTimeLeft--;
        timerDisplay.textContent = formatTime(gameTimeLeft);
        
        // Beep every second when time is 10 seconds or less (only if display is not open)
        if (gameTimeLeft <= 10 && gameTimeLeft > 0 && (!displayWindow || displayWindow.closed)) {
            playBeepSound();
        }
        
        if (gameTimeLeft <= 0) {
            clearInterval(gameTimer);
            handleGameResult(false); // Auto-fail when time runs out
        }
    }, 1000);
    
    // Send to display
    sendToDisplay('startTimer', {
        timeLeft: gameTimeLeft,
        gameType: 'number'
    });
}

function startHelpTimerWithDisplay() {
    originalStartHelpTimer();
    
    // Get the food information from the last selected number for help
    let foodInfo = null;
    if (lastSelectedNumberForHelp && foodMapping[lastSelectedNumberForHelp]) {
        const foodId = gameData.numberMapping[lastSelectedNumberForHelp];
        foodInfo = {
            food: foodMapping[lastSelectedNumberForHelp],
            foodId: foodId
        };
    }
    
    // Send to display
    sendToDisplay('startTimer', {
        timeLeft: helpTimeLeft,
        gameType: 'help',
        foodInfo: foodInfo
    });
}

function startChallengeTimerWithDisplay() {
    originalStartChallengeTimer();
    
    // Send to display
    sendToDisplay('startTimer', {
        timeLeft: challengeTimeLeft,
        gameType: 'challenge'
    });
}

// Override name and points update functions
const originalUpdateGameDisplay = updateGameDisplay;

function updateGameDisplay() {
    // Update current player indicator
    const playerSections = document.querySelectorAll('.player-section');
    playerSections.forEach(section => {
        section.style.borderColor = 'var(--border-color)';
    });
    
    const currentSection = gameState.currentPlayer === 'guest' ? 
        document.querySelector('.guest-section') : 
        document.querySelector('.host-section');
    
    currentSection.style.borderColor = 'var(--primary-color)';
    
    // Send to display
    sendToDisplay('updateNames', {
        guestName: gameState.guestName,
        hostName: gameState.hostName
    });
    
    sendToDisplay('updatePoints', {
        guestPoints: gameState.guestPoints,
        hostPoints: gameState.hostPoints
    });
    
    // Send disabled items update
    sendDisabledItemsToDisplay();
}

function sendDisabledItemsToDisplay() {
    const disabledNumbers = Array.from(completedNumbers);
    const disabledHelps = [];
    let disabledChallenge = false;
    
    // Check for disabled help items
    gridSquares.forEach((square, index) => {
        if (gridLayout[index] === 'help' && square.classList.contains('disabled')) {
            const helpType = square.getAttribute('data-help-type');
            if (helpType && !disabledHelps.includes(helpType)) {
                disabledHelps.push(helpType);
            }
        }
        if (gridLayout[index] === 'challenge' && square.classList.contains('disabled')) {
            disabledChallenge = true;
        }
    });
    
    console.log('Sending disabled items to display:', { disabledNumbers, disabledHelps, disabledChallenge });
    
    sendToDisplay('disableItems', {
        disabledNumbers,
        disabledHelps,
        disabledChallenge
    });
    
    // Also send updated points
    sendToDisplay('updatePoints', {
        guestPoints: gameState.guestPoints,
        hostPoints: gameState.hostPoints
    });
}

// Override new game function
const originalStartNewGame = startNewGame;

function startNewGameWithDisplay() {
    originalStartNewGame();
    
    // Send to display
    sendToDisplay('resetGame', {});
    sendToDisplay('updateGrid', { gridLayout });
    
    // Sync food positions with display
    syncFoodPositionsWithDisplay();
}

// Override result handling functions
function handleGameResultWithDisplay(success) {
    originalHandleGameResult(success);
    
    // Save state after game result
    saveGameState();
    
    // Send disabled items update to display
    setTimeout(() => {
        sendDisabledItemsToDisplay();
    }, 100);
}

function handleHelpResultWithDisplay(success) {
    originalHandleHelpResult(success);
    
    // Save state after help result
    saveGameState();
    
    // Send disabled items update to display
    setTimeout(() => {
        sendDisabledItemsToDisplay();
    }, 100);
}

function handleChallengeResultWithDisplay(success) {
    originalHandleChallengeResult(success);
    
    // Save state after challenge result
    saveGameState();
    
    // Send disabled items update to display
    setTimeout(() => {
        sendDisabledItemsToDisplay();
    }, 100);
}

// Function to override all original functions with display versions
function enableDisplayCommunication() {
    // Store original functions first
    storeOriginalFunctions();
    
    // Override the functions
    showGameInterface = showGameInterfaceWithDisplay;
    hideGameInterface = hideGameInterfaceWithDisplay;
    showHelpInterface = showHelpInterfaceWithDisplay;
    hideHelpInterface = hideHelpInterfaceWithDisplay;
    showChallengeInterface = showChallengeInterfaceWithDisplay;
    hideChallengeInterface = hideChallengeInterfaceWithDisplay;
    startTimer = startTimerWithDisplay;
    startHelpTimer = startHelpTimerWithDisplay;
    startChallengeTimer = startChallengeTimerWithDisplay;
    startNewGame = startNewGameWithDisplay;
    handleGameResult = handleGameResultWithDisplay;
    handleHelpResult = handleHelpResultWithDisplay;
    handleChallengeResult = handleChallengeResultWithDisplay;
}

function addPoints(player, points) {
    if (player === 'guest') {
        gameState.guestPoints += points;
        guestPointsInput.value = gameState.guestPoints;
    } else {
        gameState.hostPoints += points;
        hostPointsInput.value = gameState.hostPoints;
    }
}

// Keyboard shortcuts
document.addEventListener('keydown', function(e) {
    if (e.key === 'r' || e.key === 'R') {
        if (e.ctrlKey) {
            resetGame();
        }
    }
});

// End Game Modal Functions
function showEndGameModal() {
    // Always show guest information
    const guestPoints = gameState.guestPoints || 0;
    const guestName = gameState.guestName || 'Guest';
    
    // Update the modal content
    winnerName.textContent = guestName;
    winnerAmount.textContent = guestPoints;
    
    // Show the modal
    endGameModal.style.display = 'flex';
    
    // Add a small animation effect
    setTimeout(() => {
        endGameModal.querySelector('.end-game-content').style.transform = 'scale(1)';
        endGameModal.querySelector('.end-game-content').style.opacity = '1';
    }, 10);
    
    // Send end game data to display
    sendToDisplay('showEndGame', {
        guestName: guestName,
        guestPoints: guestPoints
    });
}

function hideEndGameModal() {
    // Hide the modal
    endGameModal.style.display = 'none';
    
    // Reset transform for next time
    const content = endGameModal.querySelector('.end-game-content');
    content.style.transform = 'scale(0.8)';
    content.style.opacity = '0';
    
    // Clear end game display
    sendToDisplay('hideEndGame', {});
}

console.log('Game script loaded successfully!');
