// Admin Panel JavaScript
class AdminPanel {
    constructor() {
        this.gameData = null;
        this.currentTab = 'foods';
        this.init();
    }

    async init() {
        await this.loadGameData();
        this.setupEventListeners();
        this.renderCurrentTab();
    }

    async loadGameData() {
        try {
            // First try to load from localStorage (user's saved data)
            const savedData = localStorage.getItem('eatOrFeedGameData');
            if (savedData) {
                this.gameData = JSON.parse(savedData);
                console.log('Game data loaded from localStorage:', this.gameData);
                // Fix any broken helper image paths
                this.fixHelperImagePaths();
                return;
            }

            // If no saved data, try to load from JSON file
            const response = await fetch('game-data.json');
            if (!response.ok) {
                throw new Error('Failed to load game data');
            }
            this.gameData = await response.json();
            console.log('Game data loaded from JSON file:', this.gameData);
            // Fix any broken helper image paths
            this.fixHelperImagePaths();
        } catch (error) {
            console.error('Error loading game data:', error);
            this.showMessage('Error loading game data. Please refresh the page.', 'error');
            // Initialize with empty data structure
            this.gameData = {
                foods: [],
                numberMapping: {},
                numberPoints: {}, // Individual points for each number
                defaultNumberPoints: {
                    successPoints: 150,
                    failPoints: -100
                },
                helpers: [],
                activeHelpers: [], // Array of active helper IDs (max 3) - will be populated when helpers are added
                challenges: [],
                superGame: {
                    foodId: ''
                },
                settings: {
                    defaultSuccessPoints: 150,
                    defaultFailPoints: -100,
                    defaultTimerMinutes: 3,
                    lastUpdated: new Date().toISOString()
                }
            };
        }
    }

    fixHelperImagePaths() {
        if (!this.gameData.helpers) {
            this.gameData.helpers = [];
        }
        
        // Default helper images mapping
        const defaultImages = {
            'helper_1': 'images/onion.png',
            'helper_2': 'images/salty.png', 
            'helper_3': 'images/tomato.png'
        };
        
        // Default helper texts (will be randomly assigned in game)
        const defaultTexts = {
            'helper_1': 'Random Text 1',
            'helper_2': 'Random Text 2', 
            'helper_3': 'Random Text 3'
        };
        
        // Default helper names
        const defaultNames = {
            'helper_1': 'Onion',
            'helper_2': 'Salty',
            'helper_3': 'Tomato'
        };
        
        // Ensure we have exactly 3 default helpers
        for (let i = 1; i <= 3; i++) {
            const helperId = `helper_${i}`;
            let helper = this.gameData.helpers.find(h => h.id === helperId);
            
            if (!helper) {
                // Create new default helper
                helper = {
                    id: helperId,
                    name: defaultNames[helperId],
                    imagePath: defaultImages[helperId],
                    text: defaultTexts[helperId],
                    successPoints: 150,
                    failPoints: -100,
                    createdAt: new Date().toISOString()
                };
                this.gameData.helpers.push(helper);
            } else {
                // Fix existing helper if needed
                if (!helper.imagePath || 
                    helper.imagePath === 'images/helper_1.' || 
                    helper.imagePath.endsWith('.')) {
                    helper.imagePath = defaultImages[helperId];
                }
                
                // Ensure default text is set
                if (!helper.text || helper.text.trim() === '') {
                    helper.text = defaultTexts[helperId];
                }
                
                // Ensure default name is set
                if (!helper.name || helper.name.trim() === '') {
                    helper.name = defaultNames[helperId];
                }
            }
        }
        
        // Remove any extra helpers beyond the 3 defaults (optional - you can comment this out if you want to keep additional helpers)
        // this.gameData.helpers = this.gameData.helpers.filter(h => ['helper_1', 'helper_2', 'helper_3'].includes(h.id));
    }

    async saveGameData(downloadJson = false) {
        try {
            this.gameData.settings.lastUpdated = new Date().toISOString();
            
            // Save to localStorage for persistence
            localStorage.setItem('eatOrFeedGameData', JSON.stringify(this.gameData));
            
            // Only download JSON if explicitly requested
            if (downloadJson) {
                this.downloadGameData();
                this.showMessage('Game data saved and JSON file downloaded!', 'success');
            } else {
                this.showMessage('Game data saved to browser!', 'success');
            }
        } catch (error) {
            console.error('Error saving game data:', error);
            this.showMessage('Error saving game data. Please try again.', 'error');
        }
    }

    downloadGameData() {
        const dataStr = JSON.stringify(this.gameData, null, 2);
        const dataBlob = new Blob([dataStr], {type: 'application/json'});
        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'game-data.json';
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    downloadImageFile(imageFile, fileName) {
        const url = URL.createObjectURL(imageFile);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    showSetupGuide() {
        const guide = `
🎮 EAT OR FEED GAME - SETUP GUIDE

📁 STEP 1: Create Folders
   Create this folder structure in your game directory:
   📂 eat or feed game/
   └── 📂 images/
       └── 📂 foods/

📝 STEP 2: Add Foods
   1. Click "Add New Food" button
   2. Enter food name and select image
   3. Click "Add Food"
   4. Download the image file that appears
   5. Place the downloaded file in images/foods/ folder

🔄 STEP 3: Assign Numbers
   1. Go to "Numbers" tab
   2. Assign foods to numbers 1-8
   3. Save changes

✅ STEP 4: Test
   Open your main game - images should appear!

💡 TIPS:
   - Keep image files in images/foods/ folder
   - Filenames must match exactly
   - Use "Download All Images" for batch setup
   - Changes save automatically to localStorage
        `;
        
        alert(guide);
    }

    downloadAllImages() {
        if (!this.gameData.foods || this.gameData.foods.length === 0) {
            this.showMessage('No foods to download images for.', 'info');
            return;
        }

        this.showMessage('Starting batch download of all food images...', 'info');
        
        // Download each image individually
        this.gameData.foods.forEach((food, index) => {
            setTimeout(() => {
                if (food.imagePath) {
                    // Create a temporary link to download the image
                    const link = document.createElement('a');
                    link.href = food.imagePath;
                    link.download = food.imagePath.split('/').pop();
                    link.style.display = 'none';
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                }
            }, index * 500); // Stagger downloads by 500ms
        });
        
        setTimeout(() => {
            this.showMessage('All images downloaded! Place them in images/foods/ folder.', 'success');
        }, this.gameData.foods.length * 500 + 1000);
    }

    notifyMainGame() {
        console.log('Notifying main game of data changes...');
        
        // Send message to main game window to refresh data
        if (window.opener && !window.opener.closed) {
            console.log('Sending message to opener window');
            window.opener.postMessage({ 
                type: 'adminDataUpdated',
                data: this.gameData 
            }, '*');
        }
        
        // Also try to refresh the current window if it's the main game
        if (window.location.pathname.includes('index.html') || window.location.pathname === '/') {
            console.log('Reloading current window');
            window.location.reload();
        }
        
        // Try to notify any other windows that might be listening
        try {
            window.parent.postMessage({ 
                type: 'adminDataUpdated',
                data: this.gameData 
            }, '*');
        } catch (e) {
            // Ignore if no parent window
        }
        
        // Also try to notify any iframe or other windows
        try {
            window.postMessage({ 
                type: 'adminDataUpdated',
                data: this.gameData 
            }, '*');
        } catch (e) {
            // Ignore if no other windows
        }
    }

    setupEventListeners() {
        // Tab navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchTab(e.target.dataset.tab);
            });
        });

        // Add food button
        document.getElementById('add-food-btn').addEventListener('click', () => {
            this.showAddFoodModal();
        });

        // Download all images button
        document.getElementById('download-all-images-btn').addEventListener('click', () => {
            this.downloadAllImages();
        });

        // Setup guide button
        document.getElementById('setup-guide-btn').addEventListener('click', () => {
            this.showSetupGuide();
        });

        // Save data buttons
        document.getElementById('save-data-btn').addEventListener('click', () => {
            this.saveGameData(true); // Download JSON
        });

        document.getElementById('save-data-btn-numbers').addEventListener('click', () => {
            this.saveGameData(true); // Download JSON
        });

        document.getElementById('save-data-btn-helpers').addEventListener('click', () => {
            this.saveGameData(true); // Download JSON
        });

        document.getElementById('save-data-btn-challenges').addEventListener('click', () => {
            this.saveGameData(true); // Download JSON
        });

        // Modal close buttons
        document.getElementById('close-add-food-modal').addEventListener('click', () => {
            this.hideAddFoodModal();
        });

        document.getElementById('close-edit-food-modal').addEventListener('click', () => {
            this.hideEditFoodModal();
        });

        // Cancel buttons
        document.getElementById('cancel-add-food').addEventListener('click', () => {
            this.hideAddFoodModal();
        });

        document.getElementById('cancel-edit-food').addEventListener('click', () => {
            this.hideEditFoodModal();
        });

        // Form submissions
        document.getElementById('add-food-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleAddFood();
        });

        document.getElementById('edit-food-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleEditFood();
        });

        // Image preview
        document.getElementById('food-image').addEventListener('change', (e) => {
            this.previewImage(e.target, 'image-preview');
        });

        document.getElementById('edit-food-image').addEventListener('change', (e) => {
            this.previewImage(e.target, 'edit-image-preview');
        });

        // Close modals when clicking outside
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    modal.classList.remove('active');
                }
            });
        });
    }

    switchTab(tabName) {
        // Update active tab button
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

        // Update active tab content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        document.getElementById(`${tabName}-tab`).classList.add('active');

        this.currentTab = tabName;
        this.renderCurrentTab();
    }

    renderCurrentTab() {
        switch (this.currentTab) {
            case 'foods':
                this.renderFoodsTab();
                break;
            case 'numbers':
                this.renderNumbersTab();
                break;
            case 'helpers':
                this.renderHelpersTab();
                break;
            case 'challenges':
                this.renderChallengesTab();
                break;
        }
    }

    renderFoodsTab() {
        const foodsGrid = document.getElementById('foods-grid');
        
        // Add search input at the top
        foodsGrid.innerHTML = `
            <div class="foods-search-container">
                <input type="text" id="foods-search-input" placeholder="Search foods by name..." 
                       onkeyup="adminPanel.filterFoodsList(this.value)">
            </div>
            <div class="foods-list" id="foods-list">
                <!-- Foods will be loaded here -->
            </div>
        `;
        
        // Render the actual foods list
        this.renderFoodsList();
    }

    renderFoodsList(searchTerm = '') {
        const foodsList = document.getElementById('foods-list');
        
        if (!this.gameData.foods || this.gameData.foods.length === 0) {
            foodsList.innerHTML = `
                <div class="empty-state">
                    <h3>No foods added yet</h3>
                    <p>Click the "Add New Food" button to get started!</p>
                </div>
            `;
            return;
        }

        // Filter foods based on search term
        const filteredFoods = this.gameData.foods.filter(food => 
            food.name.toLowerCase().includes(searchTerm.toLowerCase())
        );

        if (filteredFoods.length === 0 && searchTerm) {
            foodsList.innerHTML = `
                <div class="empty-state">
                    <h3>No foods found</h3>
                    <p>No foods match your search for "${searchTerm}"</p>
                </div>
            `;
            return;
        }

        foodsList.innerHTML = filteredFoods.map(food => {
            // Use imagePath directly - simple and reliable
            const imageSrc = food.imagePath || 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODAiIGhlaWdodD0iODAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0iI2RkZCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTAiIGZpbGw9IiM5OTkiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj5ObyBJbWFnZTwvdGV4dD48L3N2Zz4=';
            const fileName = food.imagePath ? food.imagePath.split('/').pop() : '';
            
            return `
                <div class="food-card" data-food-id="${food.id}">
                    <img src="${imageSrc}" alt="${food.name}" class="food-image" onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODAiIGhlaWdodD0iODAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0iI2RkZCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTAiIGZpbGw9IiM5OTkiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj5ObyBJbWFnZTwvdGV4dD48L3N2Zz4='">
                    <div class="food-info">
                        <div class="food-name">${food.name}</div>
                        <div class="food-filename">${fileName}</div>
                    </div>
                    <div class="food-actions">
                        <button class="btn btn-warning" onclick="adminPanel.editFood('${food.id}')">Edit</button>
                        <button class="btn btn-danger" onclick="adminPanel.deleteFood('${food.id}')">Delete</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    filterFoodsList(searchTerm) {
        this.renderFoodsList(searchTerm);
    }

    renderNumbersTab() {
        const numberMapping = document.getElementById('number-mapping');
        
        numberMapping.innerHTML = '';
        
        // Update the default points values in the HTML inputs
        const successPointsInput = document.getElementById('default-success-points');
        const failPointsInput = document.getElementById('default-fail-points');
        if (successPointsInput) {
            successPointsInput.value = this.gameData.defaultNumberPoints?.successPoints || 150;
        }
        if (failPointsInput) {
            failPointsInput.value = this.gameData.defaultNumberPoints?.failPoints || -100;
        }
        
        // Update super game configuration values
        const superGameFoodSelect = document.getElementById('super-game-food-select');
        if (superGameFoodSelect) {
            // Populate food dropdown
            superGameFoodSelect.innerHTML = '<option value="">Select Food</option>' +
                this.gameData.foods.map(food => 
                    `<option value="${food.id}" ${food.id === (this.gameData.superGame?.foodId || '') ? 'selected' : ''}>${food.name}</option>`
                ).join('');
        }
        
        // Active game foods (1-8)
        for (let i = 1; i <= 8; i++) {
            const foodId = this.gameData.numberMapping[i] || '';
            const selectedFood = this.gameData.foods.find(food => food.id === foodId);
            const isHidden = selectedFood && selectedFood.hideDisplay;
            const numberPoints = this.gameData.numberPoints?.[i] || {};
            const successPoints = numberPoints.successPoints !== undefined ? numberPoints.successPoints : (this.gameData.defaultNumberPoints?.successPoints || 150);
            const failPoints = numberPoints.failPoints !== undefined ? numberPoints.failPoints : (this.gameData.defaultNumberPoints?.failPoints || -100);
            
            numberMapping.innerHTML += `
                <div class="number-item">
                    <div class="number-item-header">
                        <div class="number-display">${i}</div>
                        <select class="food-select" data-number="${i}" onchange="adminPanel.updateNumberMapping(${i}, this.value)">
                            <option value="">Select Food</option>
                            ${this.gameData.foods.map(food => 
                                `<option value="${food.id}" ${food.id === foodId ? 'selected' : ''}>${food.name}</option>`
                            ).join('')}
                        </select>
                        ${selectedFood ? `
                            <button class="btn ${isHidden ? 'btn-warning' : 'btn-secondary'}" 
                                    onclick="adminPanel.toggleFoodDisplay(${i}, '${foodId}')"
                                    title="${isHidden ? 'Show in display' : 'Hide from display'}">
                                ${isHidden ? '👁️ Show' : '🙈 Hide'}
                            </button>
                        ` : ''}
                    </div>
                    <div class="points-controls">
                        <div class="points-input-group">
                            <label>Success Points:</label>
                            <input type="number" value="${successPoints}" 
                                   onchange="adminPanel.updateNumberPoints(${i}, 'successPoints', parseInt(this.value))">
                        </div>
                        <div class="points-input-group">
                            <label>Fail Points:</label>
                            <input type="number" value="${failPoints}" 
                                   onchange="adminPanel.updateNumberPoints(${i}, 'failPoints', parseInt(this.value))">
                        </div>
                    </div>
                </div>
            `;
        }
        
        // Visual-only foods (9-12)
        for (let i = 9; i <= 12; i++) {
            const foodId = this.gameData.numberMapping[i] || '';
            const selectedFood = this.gameData.foods.find(food => food.id === foodId);
            const numberPoints = this.gameData.numberPoints?.[i] || {};
            const successPoints = numberPoints.successPoints !== undefined ? numberPoints.successPoints : (this.gameData.defaultNumberPoints?.successPoints || 150);
            const failPoints = numberPoints.failPoints !== undefined ? numberPoints.failPoints : (this.gameData.defaultNumberPoints?.failPoints || -100);
            
            numberMapping.innerHTML += `
                <div class="number-item visual-only">
                    <div class="number-item-header">
                        <div class="number-display">${i}</div>
                        <select class="food-select" data-number="${i}" onchange="adminPanel.updateNumberMapping(${i}, this.value)">
                            <option value="">Select Food</option>
                            ${this.gameData.foods.map(food => 
                                `<option value="${food.id}" ${food.id === foodId ? 'selected' : ''}>${food.name}</option>`
                            ).join('')}
                        </select>
                    </div>
                    <div class="points-controls">
                        <div class="points-input-group">
                            <label>Success Points:</label>
                            <input type="number" value="${successPoints}" 
                                   onchange="adminPanel.updateNumberPoints(${i}, 'successPoints', parseInt(this.value))">
                        </div>
                        <div class="points-input-group">
                            <label>Fail Points:</label>
                            <input type="number" value="${failPoints}" 
                                   onchange="adminPanel.updateNumberPoints(${i}, 'failPoints', parseInt(this.value))">
                        </div>
                    </div>
                </div>
            `;
        }
    }

    renderHelpersTab() {
        const helpersList = document.getElementById('helpers-list');
        
        // Add helper button and active helpers section
        helpersList.innerHTML = `
            <div class="helpers-header">
                <div class="helpers-controls">
                    <button class="btn btn-success" onclick="adminPanel.showAddHelperModal()">+ Add New Helper</button>
                    <div class="active-helpers-info">
                        <span class="active-count">Active Helpers: ${this.getActiveHelpersCount()}/3</span>
                    </div>
                </div>
            </div>
            <div class="helpers-grid" id="helpers-grid">
                <!-- Helpers will be loaded here -->
            </div>
        `;
        
        this.renderHelpersList();
    }

    renderHelpersList() {
        const helpersGrid = document.getElementById('helpers-grid');
        
        if (!this.gameData.helpers || this.gameData.foods.length === 0) {
            helpersGrid.innerHTML = `
                <div class="empty-state">
                    <h3>No helpers configured</h3>
                    <p>Add helper items to provide assistance during the game.</p>
                </div>
            `;
            return;
        }

        helpersGrid.innerHTML = this.gameData.helpers.map(helper => {
            const isActive = this.isHelperActive(helper.id);
            const imageSrc = helper.imagePath || 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODAiIGhlaWdodD0iODAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0iI2RkZCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTAiIGZpbGw9IiM5OTkiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj5ObyBJbWFnZTwvdGV4dD48L3N2Zz4=';
            
            return `
                <div class="helper-item ${isActive ? 'active' : ''}" data-helper-id="${helper.id}">
                    <div class="helper-image-container">
                        <img src="${imageSrc}" alt="${helper.name}" class="helper-image" 
                             onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODAiIGhlaWdodD0iODAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0iI2RkZCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTAiIGZpbGw9IiM5OTkiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj5ObyBJbWFnZTwvdGV4dD48L3N2Zz4='">
                        <div class="helper-status ${isActive ? 'active' : 'inactive'}">
                            ${isActive ? '✓' : '○'}
                        </div>
                    </div>
                    <div class="helper-info">
                        <h4>${helper.name}</h4>
                        <div class="helper-text">${helper.text}</div>
                        <div class="helper-points">
                            <span class="success-points">+${helper.successPoints}</span>
                            <span class="fail-points">${helper.failPoints}</span>
                        </div>
                    </div>
                    <div class="helper-actions">
                        <button class="btn btn-info" onclick="adminPanel.editHelper('${helper.id}')">Edit</button>
                        <button class="btn ${isActive ? 'btn-warning' : 'btn-success'}" 
                                onclick="adminPanel.toggleHelperActive('${helper.id}')"
                                ${!isActive && this.getActiveHelpersCount() >= 3 ? 'disabled' : ''}>
                            ${isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <button class="btn btn-danger" onclick="adminPanel.deleteHelper('${helper.id}')">Delete</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    renderChallengesTab() {
        const challengeConfig = document.getElementById('challenge-config');
        
        if (!this.gameData.challenges || this.gameData.challenges.length === 0) {
            challengeConfig.innerHTML = `
                <div class="empty-state">
                    <h3>No challenges configured</h3>
                    <p>Add challenge items to create special game events.</p>
                </div>
            `;
            return;
        }

        challengeConfig.innerHTML = this.gameData.challenges.map(challenge => `
            <div class="challenge-item" data-challenge-id="${challenge.id}">
                <h4>${challenge.name}</h4>
                <div class="config-row">
                    <div>
                        <label>Success Points:</label>
                        <input type="number" value="${challenge.successPoints}" onchange="adminPanel.updateChallenge('${challenge.id}', 'successPoints', parseInt(this.value))">
                    </div>
                    <div>
                        <label>Fail Points:</label>
                        <input type="number" value="${challenge.failPoints}" onchange="adminPanel.updateChallenge('${challenge.id}', 'failPoints', parseInt(this.value))">
                    </div>
                </div>
                <div class="config-row">
                    <div style="grid-column: 1 / -1;">
                        <label>Challenge Text:</label>
                        <textarea onchange="adminPanel.updateChallenge('${challenge.id}', 'text', this.value)">${challenge.text}</textarea>
                    </div>
                </div>
                <div class="config-row">
                    <div>
                        <label>Actions:</label>
                        <button class="btn btn-danger" onclick="adminPanel.deleteChallenge('${challenge.id}')">Delete</button>
                    </div>
                </div>
            </div>
        `).join('');
    }

    showAddFoodModal() {
        document.getElementById('add-food-modal').classList.add('active');
        document.getElementById('add-food-form').reset();
        document.getElementById('image-preview').innerHTML = '';
    }

    hideAddFoodModal() {
        document.getElementById('add-food-modal').classList.remove('active');
    }

    showEditFoodModal(foodId) {
        const food = this.gameData.foods.find(f => f.id === foodId);
        if (!food) return;

        document.getElementById('edit-food-id').value = food.id;
        document.getElementById('edit-food-name').value = food.name;
        
        // Show current image
        document.getElementById('current-image').innerHTML = `
            <img src="${food.imagePath}" alt="${food.name}" onerror="this.style.display='none'">
        `;
        
        document.getElementById('edit-image-preview').innerHTML = '';
        document.getElementById('edit-food-modal').classList.add('active');
    }

    hideEditFoodModal() {
        document.getElementById('edit-food-modal').classList.remove('active');
    }

    previewImage(input, previewId) {
        const file = input.files[0];
        const previewElement = document.getElementById(previewId);
        
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                previewElement.innerHTML = `
                    <img src="${e.target.result}" alt="Preview">
                `;
                previewElement.classList.add('show');
            };
            reader.readAsDataURL(file);
        } else {
            previewElement.classList.remove('show');
            previewElement.innerHTML = '';
        }
    }

    async handleAddFood() {
        const formData = new FormData(document.getElementById('add-food-form'));
        const name = formData.get('foodName');
        const imageFile = formData.get('foodImage');

        if (!name || !imageFile) {
            this.showMessage('Please fill in all required fields.', 'error');
            return;
        }

        try {
            // Generate unique ID
            const id = 'food_' + Date.now();
            
            // Create filename for the image
            const fileExtension = imageFile.name.split('.').pop();
            const fileName = `${id}.${fileExtension}`;
            const imagePath = `images/foods/${fileName}`;

            // Create food object (NO imageDataUrl - keep it simple)
            const newFood = {
                id: id,
                name: name,
                imagePath: imagePath,
                createdAt: new Date().toISOString()
            };

            // Add to game data
            this.gameData.foods.push(newFood);
            
            // Download the image file
            this.downloadImageFile(imageFile, fileName);
            
            // Re-render foods tab
            this.renderFoodsTab();
            
            // Close modal
            this.hideAddFoodModal();
            
            this.showMessage(`Food added! Download the image file and place it in images/foods/ folder.`, 'success');
            
            // Save game data (localStorage only)
            await this.saveGameData(false);
            
            // Notify main game to refresh
            this.notifyMainGame();
            
        } catch (error) {
            console.error('Error adding food:', error);
            this.showMessage('Error adding food. Please try again.', 'error');
        }
    }

    async handleEditFood() {
        const formData = new FormData(document.getElementById('edit-food-form'));
        const foodId = formData.get('foodId');
        const name = formData.get('foodName');
        const imageFile = formData.get('foodImage');

        if (!name) {
            this.showMessage('Please fill in all required fields.', 'error');
            return;
        }

        try {
            const foodIndex = this.gameData.foods.findIndex(f => f.id === foodId);
            if (foodIndex === -1) {
                this.showMessage('Food not found.', 'error');
                return;
            }

            // Update food data
            this.gameData.foods[foodIndex].name = name;

            // Handle image update if provided
            if (imageFile) {
                const fileExtension = imageFile.name.split('.').pop();
                const fileName = `${foodId}.${fileExtension}`;
                const imagePath = `images/foods/${fileName}`;
                
                this.gameData.foods[foodIndex].imagePath = imagePath;
                
                // Download the updated image file
                this.downloadImageFile(imageFile, fileName);
            }

            // Re-render foods tab
            this.renderFoodsTab();
            
            // Close modal
            this.hideEditFoodModal();
            
            this.showMessage(`Food updated! ${imageFile ? `Download the image file and place it in images/foods/ folder.` : ''}`, 'success');
            
            // Save game data (localStorage only)
            await this.saveGameData(false);
            
            // Notify main game to refresh
            this.notifyMainGame();
            
        } catch (error) {
            console.error('Error updating food:', error);
            this.showMessage('Error updating food. Please try again.', 'error');
        }
    }

    async deleteFood(foodId) {
        if (!confirm('Are you sure you want to delete this food? This action cannot be undone.')) {
            return;
        }

        try {
            // Remove from foods array
            this.gameData.foods = this.gameData.foods.filter(f => f.id !== foodId);
            
            // Remove from number mapping if it's assigned
            Object.keys(this.gameData.numberMapping).forEach(number => {
                if (this.gameData.numberMapping[number] === foodId) {
                    delete this.gameData.numberMapping[number];
                }
            });

            // Note: In a real application, the image file would be deleted from the server
            // Also remove from localStorage if it exists
            localStorage.removeItem(`food_image_${foodId}`);

            // Re-render tabs
            this.renderFoodsTab();
            this.renderNumbersTab();
            
            this.showMessage('Food deleted successfully!', 'success');
            
            // Save game data (localStorage only)
            await this.saveGameData(false);
            
            // Notify main game to refresh
            this.notifyMainGame();
            
        } catch (error) {
            console.error('Error deleting food:', error);
            this.showMessage('Error deleting food. Please try again.', 'error');
        }
    }

    editFood(foodId) {
        this.showEditFoodModal(foodId);
    }

    updateNumberMapping(number, foodId) {
        if (foodId) {
            this.gameData.numberMapping[number] = foodId;
        } else {
            delete this.gameData.numberMapping[number];
        }
        
        // Re-render the numbers tab to show changes immediately
        if (this.currentTab === 'numbers') {
            this.renderNumbersTab();
        }
        
        // Save to localStorage only (no JSON download)
        this.saveGameData(false);
        // Notify main game to refresh
        this.notifyMainGame();
    }

    updateNumberPoints(number, field, value) {
        // Initialize numberPoints if it doesn't exist
        if (!this.gameData.numberPoints) {
            this.gameData.numberPoints = {};
        }
        
        // Initialize points for this number if it doesn't exist
        if (!this.gameData.numberPoints[number]) {
            this.gameData.numberPoints[number] = {};
        }
        
        // Update the specific field
        this.gameData.numberPoints[number][field] = value;
        
        // Save to localStorage only (no JSON download)
        this.saveGameData(false);
        // Notify main game to refresh
        this.notifyMainGame();
    }

    updateDefaultNumberPoints(field, value) {
        // Initialize defaultNumberPoints if it doesn't exist
        if (!this.gameData.defaultNumberPoints) {
            this.gameData.defaultNumberPoints = {};
        }
        
        // Update the specific field
        this.gameData.defaultNumberPoints[field] = value;
        
        // Save to localStorage only (no JSON download)
        this.saveGameData(false);
        // Notify main game to refresh
        this.notifyMainGame();
    }

    updateSuperGameConfig(field, value) {
        // Initialize superGame if it doesn't exist
        if (!this.gameData.superGame) {
            this.gameData.superGame = {};
        }
        
        // Update the specific field
        this.gameData.superGame[field] = value;
        
        // Save to localStorage only (no JSON download)
        this.saveGameData(false);
        // Notify main game to refresh
        this.notifyMainGame();
    }

    filterFoods(searchTerm) {
        const searchResults = document.getElementById('search-results');
        const searchInput = document.getElementById('food-search-input');
        
        if (!searchTerm || searchTerm.trim() === '') {
            searchResults.innerHTML = '';
            return;
        }
        
        const filteredFoods = this.gameData.foods.filter(food => 
            food.name.toLowerCase().includes(searchTerm.toLowerCase())
        );
        
        if (filteredFoods.length === 0) {
            searchResults.innerHTML = '<div class="no-results">No foods found matching your search.</div>';
            return;
        }
        
        searchResults.innerHTML = `
            <div class="search-results-header">
                <strong>Found ${filteredFoods.length} food(s):</strong>
            </div>
            <div class="search-results-list">
                ${filteredFoods.map(food => `
                    <div class="search-result-item" onclick="adminPanel.selectFoodFromSearch('${food.id}')">
                        <img src="${food.imagePath}" alt="${food.name}" class="search-result-image" 
                             onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0iI2RkZCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTAiIGZpbGw9IiM5OTkiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj5ObyBJbWFnZTwvdGV4dD48L3N2Zz4='">
                        <span class="search-result-name">${food.name}</span>
                    </div>
                `).join('')}
            </div>
        `;
    }

    clearFoodSearch() {
        document.getElementById('food-search-input').value = '';
        document.getElementById('search-results').innerHTML = '';
    }

    selectFoodFromSearch(foodId) {
        // Show a modal to select which number to assign this food to
        const food = this.gameData.foods.find(f => f.id === foodId);
        if (!food) return;
        
        const numbers = [];
        for (let i = 1; i <= 12; i++) {
            const currentFoodId = this.gameData.numberMapping[i] || '';
            const currentFood = this.gameData.foods.find(f => f.id === currentFoodId);
            numbers.push({
                number: i,
                currentFood: currentFood ? currentFood.name : 'Empty',
                isGameFood: i <= 8
            });
        }
        
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>Assign "${food.name}" to Number</h3>
                    <button class="close-btn" onclick="this.closest('.modal').remove()">&times;</button>
                </div>
                <div class="modal-body">
                    <p>Select which number (1-12) to assign this food to:</p>
                    <div class="number-assignment-grid">
                        ${numbers.map(num => `
                            <div class="number-assignment-item ${num.isGameFood ? 'game-food' : 'display-only'}" 
                                 onclick="adminPanel.assignFoodToNumber(${num.number}, '${foodId}'); this.closest('.modal').remove();">
                                <div class="assignment-number">${num.number}</div>
                                <div class="assignment-current">${num.currentFood}</div>
                                <div class="assignment-type">${num.isGameFood ? '🎮 Game' : '👁️ Display'}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Close modal when clicking outside
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }

    assignFoodToNumber(number, foodId) {
        this.updateNumberMapping(number, foodId);
        this.clearFoodSearch();
        this.showMessage(`Food assigned to number ${number}`, 'success');
    }

    toggleFoodDisplay(number, foodId) {
        const food = this.gameData.foods.find(f => f.id === foodId);
        if (food) {
            // Toggle the hideDisplay property
            food.hideDisplay = !food.hideDisplay;
            
            // Re-render the numbers tab to update button states
            this.renderNumbersTab();
            
            // Save to localStorage only (no JSON download)
            this.saveGameData(false);
            // Notify main game to refresh
            this.notifyMainGame();
            
            this.showMessage(`Food ${food.hideDisplay ? 'hidden from' : 'shown in'} display`, 'success');
        }
    }

    updateHelper(helperId, field, value) {
        const helper = this.gameData.helpers.find(h => h.id === helperId);
        if (helper) {
            helper[field] = value;
            // Save to localStorage only (no JSON download)
            this.saveGameData(false);
            // Notify main game to refresh
            this.notifyMainGame();
        }
    }

    updateChallenge(challengeId, field, value) {
        const challenge = this.gameData.challenges.find(c => c.id === challengeId);
        if (challenge) {
            challenge[field] = value;
            // Save to localStorage only (no JSON download)
            this.saveGameData(false);
            // Notify main game to refresh
            this.notifyMainGame();
        }
    }

    deleteHelper(helperId) {
        if (!confirm('Are you sure you want to delete this helper?')) {
            return;
        }
        
        // Remove from active helpers if it was active
        if (this.gameData.activeHelpers) {
            this.gameData.activeHelpers = this.gameData.activeHelpers.filter(id => id !== helperId);
        }
        
        this.gameData.helpers = this.gameData.helpers.filter(h => h.id !== helperId);
        this.renderHelpersTab();
        // Save to localStorage only (no JSON download)
        this.saveGameData(false);
        // Notify main game to refresh
        this.notifyMainGame();
    }

    getActiveHelpersCount() {
        return this.gameData.activeHelpers ? this.gameData.activeHelpers.length : 0;
    }

    isHelperActive(helperId) {
        return this.gameData.activeHelpers ? this.gameData.activeHelpers.includes(helperId) : false;
    }

    toggleHelperActive(helperId) {
        if (!this.gameData.activeHelpers) {
            this.gameData.activeHelpers = [];
        }
        
        const isActive = this.isHelperActive(helperId);
        
        if (isActive) {
            // Deactivate helper
            this.gameData.activeHelpers = this.gameData.activeHelpers.filter(id => id !== helperId);
        } else {
            // Activate helper (only if less than 3 are active)
            if (this.getActiveHelpersCount() < 3) {
                this.gameData.activeHelpers.push(helperId);
            } else {
                this.showMessage('Maximum 3 helpers can be active at once. Deactivate one first.', 'error');
                return;
            }
        }
        
        this.renderHelpersTab();
        this.saveGameData(false);
        this.notifyMainGame();
    }

    showAddHelperModal() {
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>Add New Helper</h3>
                    <button class="close-btn" onclick="this.closest('.modal').remove()">&times;</button>
                </div>
                <div class="modal-body">
                    <form id="add-helper-form">
                        <div class="form-group">
                            <label for="helper-name">Helper Name:</label>
                            <input type="text" id="helper-name" name="helperName" required>
                        </div>
                        <div class="form-group">
                            <label for="helper-image">Helper Image (optional):</label>
                            <input type="file" id="helper-image" name="helperImage" accept="image/*">
                            <div class="image-preview" id="helper-image-preview"></div>
                            <small style="color: #666; font-size: 0.8rem;">If no image is selected, a default image will be used based on the helper name.</small>
                        </div>
                        <div class="form-group">
                            <label for="helper-text">Help Text:</label>
                            <textarea id="helper-text" name="helperText" required></textarea>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label for="helper-success-points">Success Points:</label>
                                <input type="number" id="helper-success-points" name="successPoints" value="150" required>
                            </div>
                            <div class="form-group">
                                <label for="helper-fail-points">Fail Points:</label>
                                <input type="number" id="helper-fail-points" name="failPoints" value="-100" required>
                            </div>
                        </div>
                        <div class="form-actions">
                            <button type="button" class="btn btn-secondary" onclick="this.closest('.modal').remove()">Cancel</button>
                            <button type="submit" class="btn btn-primary">Add Helper</button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Add form submission handler
        document.getElementById('add-helper-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleAddHelper();
            modal.remove();
        });
        
        // Add image preview handler
        document.getElementById('helper-image').addEventListener('change', (e) => {
            this.previewImage(e.target, 'helper-image-preview');
        });
        
        // Close modal when clicking outside
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }

    async handleAddHelper() {
        const formData = new FormData(document.getElementById('add-helper-form'));
        const name = formData.get('helperName');
        const imageFile = formData.get('helperImage');
        const text = formData.get('helperText');
        const successPoints = parseInt(formData.get('successPoints'));
        const failPoints = parseInt(formData.get('failPoints'));

        if (!name || !text) {
            this.showMessage('Please fill in all required fields.', 'error');
            return;
        }

        try {
            // Generate unique ID
            const id = 'helper_' + Date.now();
            
            let imagePath = 'images/onion.png'; // Default image
            
            // Handle image if provided
            if (imageFile && imageFile.size > 0) {
                const fileExtension = imageFile.name.split('.').pop();
                const fileName = `${id}.${fileExtension}`;
                imagePath = `images/${fileName}`;
                
                // Download the image file
                this.downloadImageFile(imageFile, fileName);
            } else {
                // Use default image based on name
                if (name.toLowerCase().includes('salty')) {
                    imagePath = 'images/salty.png';
                } else if (name.toLowerCase().includes('tomato')) {
                    imagePath = 'images/tomato.png';
                } else if (name.toLowerCase().includes('onion')) {
                    imagePath = 'images/onion.png';
                }
            }
            
            // Use default text if none provided
            let helperText = text;
            if (!helperText || helperText.trim() === '') {
                helperText = 'Random Text'; // Will be randomly assigned in game
            }

            // Create helper object
            const newHelper = {
                id: id,
                name: name,
                imagePath: imagePath,
                text: helperText,
                successPoints: successPoints,
                failPoints: failPoints,
                createdAt: new Date().toISOString()
            };

            // Add to game data
            this.gameData.helpers.push(newHelper);
            
            // Re-render helpers tab
            this.renderHelpersTab();
            
            this.showMessage(`Helper added! ${imageFile && imageFile.size > 0 ? `Download the image file and place it in images/ folder.` : 'Using default image.'}`, 'success');
            
            // Save game data (localStorage only)
            await this.saveGameData(false);
            
            // Notify main game to refresh
            this.notifyMainGame();
            
        } catch (error) {
            console.error('Error adding helper:', error);
            this.showMessage('Error adding helper. Please try again.', 'error');
        }
    }

    editHelper(helperId) {
        const helper = this.gameData.helpers.find(h => h.id === helperId);
        if (!helper) return;

        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>Edit Helper</h3>
                    <button class="close-btn" onclick="this.closest('.modal').remove()">&times;</button>
                </div>
                <div class="modal-body">
                    <form id="edit-helper-form">
                        <input type="hidden" id="edit-helper-id" value="${helper.id}">
                        <div class="form-group">
                            <label for="edit-helper-name">Helper Name:</label>
                            <input type="text" id="edit-helper-name" name="helperName" value="${helper.name}" required>
                        </div>
                        <div class="form-group">
                            <label for="edit-helper-image">Helper Image:</label>
                            <div style="display: flex; gap: 1rem; align-items: flex-start;">
                                <div style="flex: 1;">
                                    <input type="file" id="edit-helper-image" name="helperImage" accept="image/*">
                                </div>
                                <div class="current-image">
                                    <img src="${helper.imagePath}" alt="${helper.name}">
                                </div>
                            </div>
                            <div class="image-preview" id="edit-helper-image-preview"></div>
                        </div>
                        <div class="form-group">
                            <label for="edit-helper-text">Help Text:</label>
                            <textarea id="edit-helper-text" name="helperText" required>${helper.text}</textarea>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label for="edit-helper-success-points">Success Points:</label>
                                <input type="number" id="edit-helper-success-points" name="successPoints" value="${helper.successPoints}" required>
                            </div>
                            <div class="form-group">
                                <label for="edit-helper-fail-points">Fail Points:</label>
                                <input type="number" id="edit-helper-fail-points" name="failPoints" value="${helper.failPoints}" required>
                            </div>
                        </div>
                        <div class="form-actions">
                            <button type="button" class="btn btn-secondary" onclick="this.closest('.modal').remove()">Cancel</button>
                            <button type="submit" class="btn btn-primary">Update Helper</button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Add form submission handler
        document.getElementById('edit-helper-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleEditHelper();
            modal.remove();
        });
        
        // Add image preview handler
        document.getElementById('edit-helper-image').addEventListener('change', (e) => {
            this.previewImage(e.target, 'edit-helper-image-preview');
        });
        
        // Close modal when clicking outside
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }

    async handleEditHelper() {
        const formData = new FormData(document.getElementById('edit-helper-form'));
        const helperId = document.getElementById('edit-helper-id').value;
        const name = formData.get('helperName');
        const imageFile = formData.get('helperImage');
        const text = formData.get('helperText');
        const successPoints = parseInt(formData.get('successPoints'));
        const failPoints = parseInt(formData.get('failPoints'));

        if (!name || !text) {
            this.showMessage('Please fill in all required fields.', 'error');
            return;
        }

        try {
            const helperIndex = this.gameData.helpers.findIndex(h => h.id === helperId);
            if (helperIndex === -1) {
                this.showMessage('Helper not found.', 'error');
                return;
            }

            // Update helper data
            this.gameData.helpers[helperIndex].name = name;
            this.gameData.helpers[helperIndex].text = text;
            this.gameData.helpers[helperIndex].successPoints = successPoints;
            this.gameData.helpers[helperIndex].failPoints = failPoints;

            // Handle image update if provided
            if (imageFile && imageFile.size > 0) {
                const fileExtension = imageFile.name.split('.').pop();
                const fileName = `${helperId}.${fileExtension}`;
                const imagePath = `images/${fileName}`;
                
                this.gameData.helpers[helperIndex].imagePath = imagePath;
                
                // Download the updated image file
                this.downloadImageFile(imageFile, fileName);
            }
            // If no new image is provided, keep the existing imagePath

            // Re-render helpers tab
            this.renderHelpersTab();
            
            this.showMessage(`Helper updated! ${imageFile && imageFile.size > 0 ? `Download the image file and place it in images/ folder.` : ''}`, 'success');
            
            // Save game data (localStorage only)
            await this.saveGameData(false);
            
            // Notify main game to refresh
            this.notifyMainGame();
            
        } catch (error) {
            console.error('Error updating helper:', error);
            this.showMessage('Error updating helper. Please try again.', 'error');
        }
    }

    deleteChallenge(challengeId) {
        if (!confirm('Are you sure you want to delete this challenge?')) {
            return;
        }
        
        this.gameData.challenges = this.gameData.challenges.filter(c => c.id !== challengeId);
        this.renderChallengesTab();
        // Save to localStorage only (no JSON download)
        this.saveGameData(false);
        // Notify main game to refresh
        this.notifyMainGame();
    }

    fileToDataUrl(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(e);
            reader.readAsDataURL(file);
        });
    }

    showMessage(message, type = 'info') {
        // Remove existing messages
        document.querySelectorAll('.message').forEach(msg => msg.remove());
        
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}`;
        messageDiv.textContent = message;
        
        // Insert at the top of the main content
        const main = document.querySelector('.admin-main');
        main.insertBefore(messageDiv, main.firstChild);
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            messageDiv.remove();
        }, 5000);
    }
}

// Initialize admin panel when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.adminPanel = new AdminPanel();
});
