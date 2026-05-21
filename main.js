document.addEventListener('DOMContentLoaded', () => {
    const navLinks = document.querySelectorAll('.nav-links li');
    const sections = document.querySelectorAll('.section');
    const celebrationLayer = document.getElementById('celebration-layer');
    const loginOverlay = document.getElementById('login-overlay');
    const loginCard = document.getElementById('login-card');
    const profileSelect = document.getElementById('profile-select');
    const roomCodeInput = document.getElementById('room-code-input');
    const syncHelperText = document.getElementById('sync-helper-text');
    const profileBadge = document.getElementById('profile-badge');
    const syncStatus = document.getElementById('sync-status');
    const switchProfileBtn = document.getElementById('switch-profile-btn');

    const profileLabels = { his: 'His', hers: 'Her' };
    const profileSymbols = { his: '💕', hers: '✨' };
    const reactions = ['💕', '✨', '⭐'];
    const winningConditions = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6]
    ];

    let currentProfile = localStorage.getItem('just_us_profile') || '';
    let roomId = localStorage.getItem('just_us_room') || 'just-us';
    let cloudEnabled = false;
    let db = null;
    let hisTasks = [];
    let herTasks = [];
    let togetherTasks = [];
    let notes = [];
    let memoryGifs = [];
    let memoryReactions = {};
    let gameState = createDefaultGame();
    let previousGameWinner = '';

    const sounds = {
        add: [660, 880],
        win: [523, 659, 784, 1046],
        note: [392, 523, 659],
        tap: [440]
    };

    const playSound = (name) => {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        const context = new AudioContext();
        const sequence = sounds[name] || sounds.tap;
        sequence.forEach((frequency, index) => {
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            oscillator.type = 'sine';
            oscillator.frequency.value = frequency;
            oscillator.connect(gain);
            gain.connect(context.destination);
            const start = context.currentTime + index * 0.08;
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
            oscillator.start(start);
            oscillator.stop(start + 0.18);
        });
    };

    const escapeHTML = (value = '') => String(value).replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    }[character]));

    const slugifyRoom = (value) => (value || 'just-us')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '') || 'just-us';

    function createDefaultGame() {
        return {
            board: ['', '', '', '', '', '', '', '', ''],
            turn: 'his',
            active: true,
            winner: '',
            status: 'His turn',
            updatedAt: Date.now()
        };
    }

    const firebaseConfig = window.JUST_US_FIREBASE_CONFIG || null;
    const hasFirebaseConfig = Boolean(
        window.firebase &&
        firebaseConfig &&
        firebaseConfig.apiKey &&
        !String(firebaseConfig.apiKey).includes('PASTE_')
    );

    const showSection = (target) => {
        navLinks.forEach(link => link.classList.toggle('active', link.dataset.target === target));
        sections.forEach(section => section.classList.toggle('active', section.id === target));
        document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            showSection(link.getAttribute('data-target'));
            playSound('tap');
        });
    });

    const fireConfetti = (count = 54) => {
        if (!celebrationLayer) return;
        const colors = ['#ff5d8f', '#28d7d0', '#ffd166', '#b48cff', '#49b6ff', '#8ff0c8'];
        for (let i = 0; i < count; i += 1) {
            const piece = document.createElement('span');
            piece.className = 'confetti-piece';
            piece.style.left = `${Math.random() * 100}%`;
            piece.style.width = `${6 + Math.random() * 8}px`;
            piece.style.height = `${8 + Math.random() * 12}px`;
            piece.style.background = colors[Math.floor(Math.random() * colors.length)];
            piece.style.animationDelay = `${Math.random() * 0.25}s`;
            celebrationLayer.appendChild(piece);
            setTimeout(() => piece.remove(), 2200);
        }
    };

    const floatHearts = (count = 18) => {
        if (!celebrationLayer) return;
        for (let i = 0; i < count; i += 1) {
            const heart = document.createElement('span');
            heart.className = 'floating-heart';
            heart.textContent = ['♥', '💕', '✨'][Math.floor(Math.random() * 3)];
            heart.style.left = `${10 + Math.random() * 80}%`;
            heart.style.fontSize = `${1 + Math.random() * 1.3}rem`;
            heart.style.animationDelay = `${Math.random() * 0.35}s`;
            celebrationLayer.appendChild(heart);
            setTimeout(() => heart.remove(), 2200);
        }
    };

    const celebrate = (kind = 'win') => {
        fireConfetti(kind === 'milestone' ? 80 : 54);
        floatHearts(kind === 'milestone' ? 28 : 18);
        playSound(kind === 'note' ? 'note' : 'win');
    };

    const pathFor = (key) => `rooms/${roomId}/${key}`;
    const localKey = (key) => `just_us_${roomId}_${key}`;
    const readLocal = (key, fallback) => JSON.parse(localStorage.getItem(localKey(key)) || JSON.stringify(fallback));
    const writeLocal = (key, value) => localStorage.setItem(localKey(key), JSON.stringify(value));
    const roomRef = (key) => db.ref(pathFor(key));

    const writeShared = (key, value) => {
        if (cloudEnabled) {
            return roomRef(key).set(value);
        }
        writeLocal(key, value);
        renderFromLocal(key, value);
        return Promise.resolve();
    };

    const renderFromLocal = (key, value) => {
        if (key === 'tasks/his') {
            hisTasks = value || [];
            renderTasks(hisTasks, hisTaskList, 'his');
        } else if (key === 'tasks/hers') {
            herTasks = value || [];
            renderTasks(herTasks, herTaskList, 'hers');
        } else if (key === 'tasks/together') {
            togetherTasks = value || [];
            renderTasks(togetherTasks, togetherTaskList, 'together');
        } else if (key === 'notes') {
            notes = value || [];
            renderNotes();
        } else if (key === 'game') {
            gameState = value || createDefaultGame();
            renderGame();
        } else if (key === 'memoryGifs') {
            memoryGifs = value || [];
            renderMemoryGifs();
        } else if (key === 'memoryReactions') {
            memoryReactions = value || {};
            renderAllReactionButtons();
        }
    };

    const listenShared = (key, fallback, callback) => {
        if (cloudEnabled) {
            roomRef(key).on('value', (snapshot) => callback(snapshot.val() || fallback));
        } else {
            callback(readLocal(key, fallback));
        }
    };

    const initFirebase = async () => {
        if (!hasFirebaseConfig) {
            cloudEnabled = false;
            syncHelperText.textContent = 'Firebase not configured yet: local mode will still work on this device.';
            return;
        }

        try {
            if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
            db = firebase.database();
            cloudEnabled = true;
            syncHelperText.textContent = 'Firebase configured: shared real-time mode is ready.';

            if (firebase.auth) {
                try {
                    await firebase.auth().signInAnonymously();
                } catch (error) {
                    console.warn('Anonymous auth failed. Check Firebase Auth settings if your database rules require auth.', error);
                }
            }
        } catch (error) {
            console.error('Firebase setup failed. Falling back to local mode.', error);
            cloudEnabled = false;
            syncHelperText.textContent = 'Firebase setup failed: local mode is active.';
        }
    };

    const updateSyncUI = () => {
        const profileName = profileLabels[currentProfile] || 'Not signed in';
        profileBadge.textContent = `${profileName} profile · room ${roomId}`;
        syncStatus.textContent = cloudEnabled ? 'Real-time sync on' : 'Local mode only';
        syncStatus.classList.toggle('online', cloudEnabled);
        syncStatus.classList.toggle('local', !cloudEnabled);
    };

    const showLogin = () => {
        profileSelect.value = currentProfile || 'his';
        roomCodeInput.value = roomId || 'just-us';
        document.body.classList.add('login-open');
    };

    const hideLogin = () => document.body.classList.remove('login-open');

    loginCard.addEventListener('submit', async (event) => {
        event.preventDefault();
        currentProfile = profileSelect.value;
        roomId = slugifyRoom(roomCodeInput.value);
        localStorage.setItem('just_us_profile', currentProfile);
        localStorage.setItem('just_us_room', roomId);
        await initFirebase();
        updateSyncUI();
        hideLogin();
        startSharedListeners();
        playSound('tap');
    });

    switchProfileBtn.addEventListener('click', showLogin);

    const themeSelect = document.getElementById('theme-select');
    const cycleThemeBtn = document.getElementById('cycle-theme-btn');
    const themes = ['pastel', 'neon', 'sunset', 'mint'];
    const applyTheme = (theme) => {
        document.body.classList.remove(...themes.map(item => `theme-${item}`));
        if (theme !== 'pastel') document.body.classList.add(`theme-${theme}`);
        localStorage.setItem('couple_theme', theme);
        if (themeSelect) themeSelect.value = theme;
    };

    applyTheme(localStorage.getItem('couple_theme') || 'pastel');
    themeSelect?.addEventListener('change', () => {
        applyTheme(themeSelect.value);
        playSound('tap');
    });
    cycleThemeBtn?.addEventListener('click', () => {
        const current = themeSelect?.value || 'pastel';
        const next = themes[(themes.indexOf(current) + 1) % themes.length];
        applyTheme(next);
        fireConfetti(20);
        playSound('tap');
    });

    const lottieContainer = document.getElementById('lottie-heart');
    if (lottieContainer && window.lottie) {
        lottie.loadAnimation({
            container: lottieContainer,
            renderer: 'svg',
            loop: true,
            autoplay: true,
            path: 'https://lottie.host/80ec187a-5bc4-47f6-9f7a-8fba4613ff4f/4oN2pE7M9x.json'
        });
    }

    const dailyMessages = [
        'A tiny virtual gift: one extra-long call and no clock-watching.',
        'Today is for sending one photo that says, "wish you were here."',
        'Your surprise is a shared playlist prompt: one song each, no overthinking.',
        'Gift unlocked: plan a five-minute mini date with snacks on both sides.',
        'Today, leave one note that future-you will be happy to find.'
    ];
    const dailyMessage = document.getElementById('daily-message');
    const openGiftBtn = document.getElementById('open-gift-btn');
    const dayIndex = Math.floor(new Date().setHours(0, 0, 0, 0) / 86400000) % dailyMessages.length;
    if (dailyMessage) dailyMessage.textContent = dailyMessages[dayIndex];
    openGiftBtn?.addEventListener('click', () => celebrate('note'));

    const progressElements = {
        his: { bar: document.getElementById('his-progress-bar'), text: document.getElementById('his-progress-text') },
        hers: { bar: document.getElementById('her-progress-bar'), text: document.getElementById('her-progress-text') },
        together: { bar: document.getElementById('together-progress-bar'), text: document.getElementById('together-progress-text') }
    };

    const hisTaskInput = document.getElementById('his-new-task');
    const hisTimeInput = document.getElementById('his-new-time');
    const hisAddTaskBtn = document.getElementById('his-add-task-btn');
    const hisTaskList = document.getElementById('his-task-list');
    const herTaskInput = document.getElementById('her-new-task');
    const herTimeInput = document.getElementById('her-new-time');
    const herAddTaskBtn = document.getElementById('her-add-task-btn');
    const herTaskList = document.getElementById('her-task-list');
    const togetherTaskInput = document.getElementById('together-new-task');
    const togetherTimeInput = document.getElementById('together-new-time');
    const togetherAddTaskBtn = document.getElementById('together-add-task-btn');
    const togetherTaskList = document.getElementById('together-task-list');

    const getTasksByType = (type) => {
        if (type === 'his') return hisTasks;
        if (type === 'hers') return herTasks;
        return togetherTasks;
    };

    const setTasksByType = (type, tasks) => {
        if (type === 'his') hisTasks = tasks;
        else if (type === 'hers') herTasks = tasks;
        else togetherTasks = tasks;
    };

    const updateProgress = (tasks, type) => {
        const completed = tasks.filter(task => task.completed).length;
        const percent = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
        if (progressElements[type]?.bar) progressElements[type].bar.style.width = `${percent}%`;
        if (progressElements[type]?.text) progressElements[type].text.textContent = `${percent}% complete`;
    };

    const renderTasks = (tasks, listElement, type) => {
        listElement.innerHTML = '';
        tasks.forEach((task, index) => {
            const li = document.createElement('li');
            li.className = `task-item ${task.completed ? 'completed' : ''}`;
            const author = task.author ? `<span class="task-time">By ${escapeHTML(profileLabels[task.author] || task.author)}</span>` : '';
            const timeHTML = task.time ? `<span class="task-time">⏰ ${escapeHTML(task.time)}</span>` : '';
            li.innerHTML = `
                <input type="checkbox" ${task.completed ? 'checked' : ''} data-index="${index}" data-type="${type}">
                <div class="task-details">
                    <span class="task-text">${escapeHTML(task.text)}</span>
                    ${timeHTML}
                    ${author}
                </div>
                <button class="delete-btn" data-index="${index}" data-type="${type}" type="button">✕</button>
            `;
            listElement.appendChild(li);
        });

        listElement.querySelectorAll('input[type="checkbox"]').forEach(checkbox => {
            checkbox.addEventListener('change', () => toggleTask(Number(checkbox.dataset.index), checkbox.dataset.type));
        });
        listElement.querySelectorAll('.delete-btn').forEach(button => {
            button.addEventListener('click', () => deleteTask(Number(button.dataset.index), button.dataset.type));
        });
        updateProgress(tasks, type);
    };

    const persistTasks = (type, tasks) => {
        setTasksByType(type, tasks);
        return writeShared(`tasks/${type}`, tasks);
    };

    const toggleTask = (index, type) => {
        const tasks = [...getTasksByType(type)];
        if (!tasks[index]) return;
        const wasCompleted = tasks[index].completed;
        tasks[index] = {
            ...tasks[index],
            completed: !tasks[index].completed,
            completedBy: !tasks[index].completed ? currentProfile : '',
            updatedAt: Date.now()
        };
        persistTasks(type, tasks).then(() => {
            if (!wasCompleted && tasks[index].completed) {
                fireConfetti(26);
                playSound('add');
                completedTogetherMilestone(tasks, type);
            }
        });
    };

    const deleteTask = (index, type) => {
        const tasks = [...getTasksByType(type)];
        tasks.splice(index, 1);
        persistTasks(type, tasks);
    };

    const addTask = (tasks, input, timeInput, type) => {
        const text = input.value.trim();
        const time = timeInput.value;
        if (!text) return;
        const nextTasks = [
            ...tasks,
            {
                id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
                text,
                time,
                completed: false,
                author: currentProfile,
                createdAt: Date.now()
            }
        ];
        input.value = '';
        timeInput.value = '';
        persistTasks(type, nextTasks).then(() => playSound('add'));
    };

    const completedTogetherMilestone = (tasks, type) => {
        if (type !== 'together') return;
        const completed = tasks.filter(task => task.completed).length;
        const milestoneKey = `just_us_${roomId}_together_milestone`;
        const lastMilestone = Number(localStorage.getItem(milestoneKey) || '0');
        if (completed >= 10 && completed > lastMilestone) {
            localStorage.setItem(milestoneKey, String(completed));
            celebrate('milestone');
        }
    };

    hisAddTaskBtn.addEventListener('click', () => addTask(hisTasks, hisTaskInput, hisTimeInput, 'his'));
    herAddTaskBtn.addEventListener('click', () => addTask(herTasks, herTaskInput, herTimeInput, 'hers'));
    togetherAddTaskBtn.addEventListener('click', () => addTask(togetherTasks, togetherTaskInput, togetherTimeInput, 'together'));
    [hisTaskInput, herTaskInput, togetherTaskInput].forEach((input, index) => {
        const buttons = [hisAddTaskBtn, herAddTaskBtn, togetherAddTaskBtn];
        input.addEventListener('keypress', (event) => {
            if (event.key === 'Enter') buttons[index].click();
        });
    });

    const galleryGrid = document.querySelector('.gallery-grid');
    const memoryGifInput = document.getElementById('memory-gif-input');
    const addMemoryGifBtn = document.getElementById('add-memory-gif-btn');

    const addReactionButtons = (item) => {
        const memoryId = item.dataset.memoryId;
        const bar = item.querySelector('.reaction-bar');
        if (!bar) return;
        bar.innerHTML = reactions.map(reaction => {
            const count = memoryReactions[memoryId]?.[reaction] || 0;
            return `<button type="button" data-reaction="${reaction}" title="React ${reaction}">${reaction}${count ? ` ${count}` : ''}</button>`;
        }).join('');
        bar.querySelectorAll('button').forEach(button => {
            button.addEventListener('click', () => {
                const reaction = button.dataset.reaction;
                memoryReactions[memoryId] = memoryReactions[memoryId] || {};
                memoryReactions[memoryId][reaction] = (memoryReactions[memoryId][reaction] || 0) + 1;
                writeShared('memoryReactions', memoryReactions);
                floatHearts(6);
                playSound('tap');
            });
        });
    };

    const renderAllReactionButtons = () => document.querySelectorAll('.gallery-item').forEach(addReactionButtons);

    const renderMemoryGifs = () => {
        galleryGrid.querySelectorAll('.dynamic-memory').forEach(item => item.remove());
        memoryGifs.forEach((memory, index) => {
            const item = document.createElement('div');
            item.className = 'gallery-item dynamic-memory';
            item.dataset.memoryId = memory.id || `gif-${index}`;
            item.innerHTML = `<img src="${escapeHTML(memory.url || memory)}" alt="Added memory GIF"><div class="reaction-bar"></div>`;
            galleryGrid.appendChild(item);
            addReactionButtons(item);
        });
        renderAllReactionButtons();
    };

    document.querySelectorAll('.gallery-item').forEach(addReactionButtons);
    addMemoryGifBtn?.addEventListener('click', () => {
        const url = memoryGifInput.value.trim();
        if (!url) return;
        const nextGifs = [
            ...memoryGifs,
            {
                id: `gif-${Date.now()}`,
                url,
                author: currentProfile,
                createdAt: Date.now()
            }
        ];
        memoryGifInput.value = '';
        writeShared('memoryGifs', nextGifs).then(() => celebrate('note'));
    });

    const cells = document.querySelectorAll('.cell');
    const resetBtn = document.getElementById('reset-game-btn');
    const gameStatus = document.getElementById('game-status');

    const evaluateGame = (state) => {
        const board = state.board || createDefaultGame().board;
        for (const condition of winningConditions) {
            const [a, b, c] = condition;
            if (board[a] && board[a] === board[b] && board[a] === board[c]) {
                const winner = board[a] === profileSymbols.his ? 'his' : 'hers';
                return {
                    ...state,
                    active: false,
                    winner,
                    status: `${profileLabels[winner]} wins!`
                };
            }
        }
        if (!board.includes('')) {
            return { ...state, active: false, winner: 'draw', status: "It's a draw!" };
        }
        return state;
    };

    const renderGame = () => {
        const board = gameState.board || createDefaultGame().board;
        cells.forEach((cell, index) => {
            cell.textContent = board[index] || '';
            cell.classList.toggle('locked', !gameState.active || gameState.turn !== currentProfile || Boolean(board[index]));
        });

        if (!gameState.active) {
            gameStatus.textContent = gameState.status || 'Game over';
        } else {
            const turnName = profileLabels[gameState.turn] || 'His';
            const mine = gameState.turn === currentProfile ? 'Your turn' : `${turnName}'s turn`;
            gameStatus.textContent = `${mine} ${profileSymbols[gameState.turn] || '💕'}`;
        }

        if (gameState.winner && gameState.winner !== previousGameWinner) {
            previousGameWinner = gameState.winner;
            if (gameState.winner === 'draw') fireConfetti(24);
            else celebrate('win');
        }
    };

    const makeMove = (index) => {
        if (!currentProfile || !gameState.active || gameState.turn !== currentProfile || gameState.board[index]) return;

        if (cloudEnabled) {
            roomRef('game').transaction((current) => {
                const next = current || createDefaultGame();
                if (!next.active || next.turn !== currentProfile || next.board[index]) return;
                const board = [...next.board];
                board[index] = profileSymbols[currentProfile];
                return evaluateGame({
                    ...next,
                    board,
                    turn: currentProfile === 'his' ? 'hers' : 'his',
                    lastMoveBy: currentProfile,
                    updatedAt: Date.now()
                });
            });
        } else {
            const board = [...gameState.board];
            board[index] = profileSymbols[currentProfile];
            const next = evaluateGame({
                ...gameState,
                board,
                turn: currentProfile === 'his' ? 'hers' : 'his',
                lastMoveBy: currentProfile,
                updatedAt: Date.now()
            });
            writeShared('game', next);
        }
        playSound('tap');
    };

    cells.forEach(cell => {
        cell.addEventListener('click', () => {
            const index = Number(cell.getAttribute('data-index'));
            makeMove(index);
            cell.classList.remove('pop');
            void cell.offsetWidth;
            cell.classList.add('pop');
        });
    });

    resetBtn.addEventListener('click', () => {
        previousGameWinner = '';
        writeShared('game', createDefaultGame());
        playSound('tap');
    });

    const rpsStatus = document.getElementById('rps-status');
    document.querySelectorAll('.rps-choice').forEach(button => {
        button.addEventListener('click', () => {
            const player = button.dataset.choice;
            const choices = ['Rock', 'Paper', 'Scissors'];
            const love = choices[Math.floor(Math.random() * choices.length)];
            const wins = (
                (player === 'Rock' && love === 'Scissors') ||
                (player === 'Paper' && love === 'Rock') ||
                (player === 'Scissors' && love === 'Paper')
            );
            if (player === love) {
                rpsStatus.textContent = `Both picked ${player}. A perfect tie.`;
                fireConfetti(20);
            } else if (wins) {
                rpsStatus.textContent = `${player} beats ${love}. You win this round!`;
                celebrate('win');
            } else {
                rpsStatus.textContent = `${love} beats ${player}. Love wins this one.`;
                floatHearts(12);
                playSound('tap');
            }
        });
    });

    const noteInput = document.getElementById('note-input');
    const noteGifInput = document.getElementById('note-gif-input');
    const saveNoteBtn = document.getElementById('save-note-btn');
    const notesContainer = document.getElementById('notes-container');

    document.querySelectorAll('.sticker-btn').forEach(button => {
        button.addEventListener('click', () => {
            noteInput.value = `${noteInput.value}${noteInput.value ? ' ' : ''}${button.dataset.sticker}`;
            noteInput.focus();
            playSound('tap');
        });
    });

    const renderNotes = () => {
        notesContainer.innerHTML = '';
        notes.forEach((note, index) => {
            const div = document.createElement('div');
            div.className = 'note-card';
            const gifHTML = note.gif ? `<img class="note-gif" src="${escapeHTML(note.gif)}" alt="Attached note GIF">` : '';
            const noteReactions = note.reactions || {};
            const author = profileLabels[note.author] || 'Someone';
            div.innerHTML = `
                <span class="note-date">${escapeHTML(author)} · ${escapeHTML(note.date || '')}</span>
                <p>${escapeHTML(note.text)}</p>
                ${gifHTML}
                <div class="note-reactions">
                    ${reactions.map(reaction => `<button type="button" data-note="${index}" data-reaction="${reaction}">${reaction}${noteReactions[reaction] ? ` ${noteReactions[reaction]}` : ''}</button>`).join('')}
                </div>
            `;
            notesContainer.appendChild(div);
        });

        notesContainer.querySelectorAll('.note-reactions button').forEach(button => {
            button.addEventListener('click', () => {
                const index = Number(button.dataset.note);
                const reaction = button.dataset.reaction;
                notes[index].reactions = notes[index].reactions || {};
                notes[index].reactions[reaction] = (notes[index].reactions[reaction] || 0) + 1;
                writeShared('notes', notes);
                floatHearts(6);
            });
        });
    };

    saveNoteBtn.addEventListener('click', () => {
        const text = noteInput.value.trim();
        const gif = noteGifInput.value.trim();
        if (!text) return;
        const nextNotes = [
            {
                id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
                text,
                gif,
                author: currentProfile,
                date: new Date().toLocaleString(),
                reactions: {},
                createdAt: Date.now()
            },
            ...notes
        ];
        noteInput.value = '';
        noteGifInput.value = '';
        writeShared('notes', nextNotes).then(() => celebrate('note'));
    });

    const fabMenu = document.querySelector('.fab-menu');
    const fabMain = document.getElementById('fab-main');
    const scrollTopBtn = document.getElementById('scroll-top-btn');
    fabMain?.addEventListener('click', () => {
        fabMenu.classList.toggle('open');
        playSound('tap');
    });
    document.querySelectorAll('.fab-actions button').forEach(button => {
        button.addEventListener('click', () => {
            showSection(button.dataset.target);
            fabMenu.classList.remove('open');
        });
    });
    scrollTopBtn?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    window.addEventListener('scroll', () => {
        scrollTopBtn?.classList.toggle('visible', window.scrollY > 260);
    });

    const startSharedListeners = () => {
        if (cloudEnabled && db) {
            db.ref(`rooms/${roomId}`).off();
            roomRef('meta').update({
                roomId,
                lastJoinedProfile: currentProfile,
                lastJoinedAt: Date.now()
            });
        }

        listenShared('tasks/his', [], (value) => {
            hisTasks = value || [];
            renderTasks(hisTasks, hisTaskList, 'his');
        });
        listenShared('tasks/hers', [], (value) => {
            herTasks = value || [];
            renderTasks(herTasks, herTaskList, 'hers');
        });
        listenShared('tasks/together', [], (value) => {
            togetherTasks = value || [];
            renderTasks(togetherTasks, togetherTaskList, 'together');
        });
        listenShared('notes', [], (value) => {
            notes = value || [];
            renderNotes();
        });
        listenShared('memoryGifs', [], (value) => {
            memoryGifs = value || [];
            renderMemoryGifs();
        });
        listenShared('memoryReactions', {}, (value) => {
            memoryReactions = value || {};
            renderAllReactionButtons();
        });
        listenShared('game', createDefaultGame(), (value) => {
            gameState = value || createDefaultGame();
            renderGame();
        });
    };

    if (currentProfile) {
        initFirebase().then(() => {
            updateSyncUI();
            hideLogin();
            startSharedListeners();
        });
    } else {
        updateSyncUI();
        showLogin();
    }
});
