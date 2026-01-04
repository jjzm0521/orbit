// ===== Orbit - Main Application =====

// ===== Data Layer =====
const DB_KEY = 'orbit_data';

const defaultData = {
    areas: [],
    habits: [],
    habitLogs: [],
    tasks: [],
    projects: [],
    goals: [],
    settings: {
        darkMode: true,
        accentColor: '#6366f1',
        widgetOrder: ['habits', 'tasks', 'goals', 'summary']
    }
};

function loadData() {
    try {
        const saved = localStorage.getItem(DB_KEY);
        if (saved) {
            return { ...defaultData, ...JSON.parse(saved) };
        }
    } catch (e) {
        console.error('Error loading data:', e);
    }
    return { ...defaultData };
}

function saveData(data) {
    try {
        localStorage.setItem(DB_KEY, JSON.stringify(data));
    } catch (e) {
        console.error('Error saving data:', e);
    }
}

let appData = loadData();

// ===== Utility Functions =====
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function formatDate(date) {
    const d = new Date(date);
    const options = { weekday: 'long', day: 'numeric', month: 'long' };
    return d.toLocaleDateString('es-ES', options);
}

function getToday() {
    return new Date().toISOString().split('T')[0];
}

function getDayOfWeek() {
    return new Date().getDay();
}

function getWeekStart() {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(now.setDate(diff)).toISOString().split('T')[0];
}

function isHabitDueToday(habit) {
    if (habit.frequency === 'daily') return true;
    if (habit.frequency === 'weekly' && habit.days) {
        return habit.days.includes(getDayOfWeek());
    }
    return true;
}

function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Buenos días';
    if (hour < 19) return 'Buenas tardes';
    return 'Buenas noches';
}

// ===== Toast Notifications =====
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = { success: '✓', error: '✕', warning: '⚠' };
    toast.innerHTML = `<span>${icons[type] || '•'}</span><span>${message}</span>`;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ===== Modal System =====
const modalOverlay = document.getElementById('modal-overlay');
let currentModal = null;

function openModal(modalId) {
    const template = document.getElementById(modalId);
    if (!template) return;

    modalOverlay.innerHTML = '';
    const content = template.content.cloneNode(true);
    modalOverlay.appendChild(content);
    modalOverlay.classList.remove('hidden');

    requestAnimationFrame(() => {
        modalOverlay.classList.add('show');
    });

    currentModal = modalId;
    setupModalEvents();
}

function closeModal() {
    modalOverlay.classList.remove('show');
    setTimeout(() => {
        modalOverlay.classList.add('hidden');
        modalOverlay.innerHTML = '';
    }, 250);
    currentModal = null;
}

function setupModalEvents() {
    modalOverlay.querySelectorAll('[data-close-modal]').forEach(btn => {
        btn.addEventListener('click', closeModal);
    });

    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) closeModal();
    });

    // Form-specific setup
    setupFormEvents();
}

// ===== Navigation =====
let currentTab = 'home';

function switchTab(tabId) {
    currentTab = tabId;

    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.tab === tabId);
    });

    renderCurrentTab();
}

function renderCurrentTab() {
    const content = document.getElementById('content');

    switch (currentTab) {
        case 'home':
            renderHomeTab(content);
            break;
        case 'habits':
            renderHabitsTab(content);
            break;
        case 'tasks':
            renderTasksTab(content);
            break;
        case 'goals':
            renderGoalsTab(content);
            break;
        case 'settings':
            renderSettingsTab(content);
            break;
    }
}

// ===== Render Functions =====
function renderHomeTab(container) {
    const todayHabits = appData.habits.filter(isHabitDueToday);
    const todayDate = getToday();

    container.innerHTML = `
        <div class="widget" id="widget-habits">
            <div class="widget-header">
                <h2 class="widget-title"><span class="widget-icon">🎯</span>Hábitos de hoy</h2>
                <button class="btn-text" onclick="openHabitModal()">+ Nuevo</button>
            </div>
            <div class="habits-list" id="habits-list">
                ${todayHabits.length === 0 ? `
                    <div class="empty-state">
                        <span class="empty-icon">🌱</span>
                        <p>No tienes hábitos aún</p>
                        <button class="btn-primary btn-sm" onclick="openHabitModal()">Crear mi primer hábito</button>
                    </div>
                ` : todayHabits.map(habit => renderHabitItem(habit, todayDate)).join('')}
            </div>
        </div>
        
        <div class="widget" id="widget-tasks">
            <div class="widget-header">
                <h2 class="widget-title"><span class="widget-icon">⚡</span>Tareas pendientes</h2>
                <button class="btn-text" onclick="openTaskModal()">+ Nueva</button>
            </div>
            <div class="tasks-list" id="tasks-list">
                ${renderTasksList()}
            </div>
        </div>
        
        <div class="widget" id="widget-goals">
            <div class="widget-header">
                <h2 class="widget-title"><span class="widget-icon">🚀</span>Metas activas</h2>
                <button class="btn-text" onclick="openGoalModal()">+ Nueva</button>
            </div>
            <div class="goals-list" id="goals-list">
                ${renderGoalsList()}
            </div>
        </div>
        
        <div class="widget" id="widget-summary">
            <div class="widget-header">
                <h2 class="widget-title"><span class="widget-icon">📈</span>Resumen semanal</h2>
            </div>
            <div class="summary-content">
                ${renderWeekChart()}
            </div>
        </div>
    `;

    updateStats();
}

function renderHabitItem(habit, date) {
    const log = appData.habitLogs.find(l => l.habitId === habit.id && l.date === date);
    const isCompleted = log && (habit.type === 'check' ? log.value === 1 : log.value >= habit.target);
    const streak = calculateStreak(habit.id);

    return `
        <div class="habit-item ${isCompleted ? 'completed' : ''}" onclick="toggleHabit('${habit.id}')">
            <div class="habit-check">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"/>
                </svg>
            </div>
            <div class="habit-info">
                <div class="habit-name">
                    <span class="habit-icon">${habit.icon || '✅'}</span>
                    ${habit.name}
                </div>
                <div class="habit-meta">
                    ${habit.type === 'number' ? `${log?.value || 0}/${habit.target} ${habit.unit || ''}` : (isCompleted ? 'Completado' : 'Pendiente')}
                </div>
            </div>
            ${streak > 1 ? `<span class="habit-streak">🔥 ${streak}</span>` : ''}
        </div>
    `;
}

function renderTasksList() {
    const pendingTasks = appData.tasks.filter(t => t.status !== 'done').slice(0, 5);

    if (pendingTasks.length === 0) {
        return `
            <div class="empty-state">
                <span class="empty-icon">📝</span>
                <p>Sin tareas pendientes</p>
                <button class="btn-primary btn-sm" onclick="openTaskModal()">Agregar tarea</button>
            </div>
        `;
    }

    return pendingTasks.map(task => {
        const isOverdue = task.dueDate && new Date(task.dueDate) < new Date();
        return `
            <div class="task-item priority-${task.priority} ${task.status === 'done' ? 'completed' : ''}" onclick="toggleTask('${task.id}')">
                <div class="task-check">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                        <polyline points="20 6 9 17 4 12"/>
                    </svg>
                </div>
                <div class="task-info">
                    <div class="task-title">${task.title}</div>
                    ${task.dueDate ? `<div class="task-due ${isOverdue ? 'overdue' : ''}">📅 ${formatDate(task.dueDate)}</div>` : ''}
                </div>
            </div>
        `;
    }).join('');
}

function renderGoalsList() {
    const activeGoals = appData.goals.filter(g => g.status === 'active').slice(0, 3);

    if (activeGoals.length === 0) {
        return `
            <div class="empty-state">
                <span class="empty-icon">🎯</span>
                <p>Define tus metas</p>
                <button class="btn-primary btn-sm" onclick="openGoalModal()">Crear meta</button>
            </div>
        `;
    }

    return activeGoals.map(goal => {
        const progress = goal.tracking === 'manual' ? goal.progress : Math.round((goal.currentValue / goal.targetValue) * 100);
        return `
            <div class="goal-item" onclick="openGoalModal('${goal.id}')">
                <div class="goal-header">
                    <span class="goal-icon">${goal.icon || '🎯'}</span>
                    <span class="goal-title">${goal.name}</span>
                </div>
                <div class="goal-progress-bar">
                    <div class="goal-progress-fill" style="width: ${Math.min(progress, 100)}%"></div>
                </div>
                <div class="goal-meta">
                    <span>${progress}% completado</span>
                    <span>Meta: ${new Date(goal.endDate).toLocaleDateString('es-ES', { month: 'short', day: 'numeric' })}</span>
                </div>
            </div>
        `;
    }).join('');
}

function renderWeekChart() {
    const days = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
    const today = getDayOfWeek();
    const weekData = calculateWeekData();

    return `
        <div class="week-chart">
            ${days.map((day, index) => `
                <div class="week-day ${index === today ? 'today' : ''}">
                    <div class="week-bar">
                        <div class="week-bar-fill" style="height: ${weekData[index]}%"></div>
                    </div>
                    <span class="week-label">${day}</span>
                </div>
            `).join('')}
        </div>
    `;
}

// ===== Habits Tab =====
function renderHabitsTab(container) {
    container.innerHTML = `
        <div class="page-header">
            <h2>Todos los hábitos</h2>
            <button class="btn-primary" onclick="openHabitModal()">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Nuevo
            </button>
        </div>
        <div class="filter-tabs">
            <button class="filter-tab active" data-filter="all">Todos</button>
            <button class="filter-tab" data-filter="daily">Diarios</button>
            <button class="filter-tab" data-filter="weekly">Semanales</button>
        </div>
        <div class="all-habits-list">
            ${appData.habits.length === 0 ? `
                <div class="empty-state">
                    <span class="empty-icon">🌱</span>
                    <p>No tienes hábitos aún</p>
                    <button class="btn-primary" onclick="openHabitModal()">Crear mi primer hábito</button>
                </div>
            ` : appData.habits.map(habit => `
                <div class="habit-item" onclick="openHabitModal('${habit.id}')" style="cursor: pointer;">
                    <div class="habit-info">
                        <div class="habit-name">
                            <span class="habit-icon">${habit.icon || '✅'}</span>
                            ${habit.name}
                        </div>
                        <div class="habit-meta">
                            ${habit.frequency === 'daily' ? 'Todos los días' : 'Días específicos'}
                            ${habit.type === 'number' ? ` • Meta: ${habit.target} ${habit.unit || ''}` : ''}
                        </div>
                    </div>
                    <span class="habit-streak">🔥 ${calculateStreak(habit.id)}</span>
                </div>
            `).join('')}
        </div>
    `;
}

// ===== Tasks Tab =====
function renderTasksTab(container) {
    container.innerHTML = `
        <div class="page-header">
            <h2>Tareas & Proyectos</h2>
            <button class="btn-primary" onclick="openTaskModal()">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Nueva
            </button>
        </div>
        <div class="projects-container">
            ${renderProjectsAndTasks()}
        </div>
    `;
}

function renderProjectsAndTasks() {
    const projects = appData.projects;
    const unassignedTasks = appData.tasks.filter(t => !t.projectId);

    let html = '';

    // Unassigned tasks first
    if (unassignedTasks.length > 0) {
        html += `
            <div class="project-card">
                <div class="project-header">
                    <span class="project-icon">📋</span>
                    <div class="project-info">
                        <div class="project-name">Tareas sin proyecto</div>
                        <div class="project-progress">${unassignedTasks.filter(t => t.status === 'done').length}/${unassignedTasks.length} completadas</div>
                    </div>
                </div>
                <div class="project-tasks">
                    ${unassignedTasks.map(task => renderTaskItem(task)).join('')}
                </div>
            </div>
        `;
    }

    // Projects
    projects.forEach(project => {
        const projectTasks = appData.tasks.filter(t => t.projectId === project.id);
        const completed = projectTasks.filter(t => t.status === 'done').length;

        html += `
            <div class="project-card">
                <div class="project-header" onclick="openProjectModal('${project.id}')">
                    <span class="project-icon">${project.icon || '📁'}</span>
                    <div class="project-info">
                        <div class="project-name">${project.name}</div>
                        <div class="project-progress">${completed}/${projectTasks.length} tareas</div>
                    </div>
                </div>
                ${projectTasks.length > 0 ? `
                    <div class="project-tasks">
                        ${projectTasks.map(task => renderTaskItem(task)).join('')}
                    </div>
                ` : ''}
            </div>
        `;
    });

    if (html === '') {
        html = `
            <div class="empty-state">
                <span class="empty-icon">📝</span>
                <p>No tienes tareas ni proyectos</p>
                <button class="btn-primary" onclick="openTaskModal()">Crear tarea</button>
                <button class="btn-secondary" onclick="openProjectModal()" style="margin-top: 0.5rem;">Crear proyecto</button>
            </div>
        `;
    }

    return html;
}

function renderTaskItem(task) {
    return `
        <div class="task-item priority-${task.priority} ${task.status === 'done' ? 'completed' : ''}" onclick="toggleTask('${task.id}')">
            <div class="task-check">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20 6 9 17 4 12"/>
                </svg>
            </div>
            <div class="task-info">
                <div class="task-title">${task.title}</div>
                ${task.dueDate ? `<div class="task-due">📅 ${new Date(task.dueDate).toLocaleDateString('es-ES')}</div>` : ''}
            </div>
        </div>
    `;
}

// ===== Goals Tab =====
function renderGoalsTab(container) {
    container.innerHTML = `
        <div class="page-header">
            <h2>Mis metas</h2>
            <button class="btn-primary" onclick="openGoalModal()">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Nueva
            </button>
        </div>
        <div class="filter-tabs">
            <button class="filter-tab active" data-filter="active">Activas</button>
            <button class="filter-tab" data-filter="achieved">Logradas</button>
            <button class="filter-tab" data-filter="all">Todas</button>
        </div>
        <div class="all-goals-list">
            ${appData.goals.filter(g => g.status === 'active').length === 0 ? `
                <div class="empty-state">
                    <span class="empty-icon">🎯</span>
                    <p>No tienes metas activas</p>
                    <button class="btn-primary" onclick="openGoalModal()">Crear meta</button>
                </div>
            ` : appData.goals.filter(g => g.status === 'active').map(goal => {
        const progress = goal.tracking === 'manual' ? goal.progress : Math.round((goal.currentValue / goal.targetValue) * 100);
        return `
                    <div class="goal-item" onclick="openGoalModal('${goal.id}')">
                        <div class="goal-header">
                            <span class="goal-icon">${goal.icon || '🎯'}</span>
                            <span class="goal-title">${goal.name}</span>
                        </div>
                        <div class="goal-progress-bar">
                            <div class="goal-progress-fill" style="width: ${Math.min(progress, 100)}%"></div>
                        </div>
                        <div class="goal-meta">
                            <span>${goal.tracking === 'number' ? `${goal.currentValue || 0}/${goal.targetValue} ${goal.unit || ''}` : `${progress}%`}</span>
                            <span>${formatDate(goal.endDate)}</span>
                        </div>
                    </div>
                `;
    }).join('')}
        </div>
    `;
}

// ===== Settings Tab =====
function renderSettingsTab(container) {
    container.innerHTML = `
        <div class="page-header">
            <h2>Configuración</h2>
        </div>
        <div class="settings-container">
            <div class="settings-section">
                <div class="settings-section-header">
                    <h3><span class="section-icon">📂</span>Áreas</h3>
                    <button class="btn-text" onclick="openAreaModal()">+ Nueva área</button>
                </div>
                <div class="areas-list">
                    ${appData.areas.length === 0 ? '<p style="color: var(--text-secondary); text-align: center; padding: 1rem;">No hay áreas creadas</p>' :
            appData.areas.map(area => `
                        <div class="area-item">
                            <div class="area-color" style="background: ${area.color}"></div>
                            <span class="area-icon">${area.icon || '📂'}</span>
                            <span class="area-name">${area.name}</span>
                            <div class="area-actions">
                                <button class="btn-sm-icon" onclick="openAreaModal('${area.id}')">✏️</button>
                                <button class="btn-sm-icon" onclick="deleteArea('${area.id}')">🗑️</button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
            
            <div class="settings-section">
                <div class="settings-section-header">
                    <h3><span class="section-icon">📁</span>Proyectos</h3>
                    <button class="btn-text" onclick="openProjectModal()">+ Nuevo proyecto</button>
                </div>
                <div class="areas-list">
                    ${appData.projects.length === 0 ? '<p style="color: var(--text-secondary); text-align: center; padding: 1rem;">No hay proyectos creados</p>' :
            appData.projects.map(project => `
                        <div class="area-item">
                            <span class="area-icon">${project.icon || '📁'}</span>
                            <span class="area-name">${project.name}</span>
                            <div class="area-actions">
                                <button class="btn-sm-icon" onclick="openProjectModal('${project.id}')">✏️</button>
                                <button class="btn-sm-icon" onclick="deleteProject('${project.id}')">🗑️</button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
            
            <div class="settings-section">
                <div class="settings-section-header">
                    <h3><span class="section-icon">💾</span>Datos</h3>
                </div>
                <div class="settings-options">
                    <button class="setting-btn" onclick="exportData()">
                        <span>📤 Exportar datos</span>
                        <span class="setting-arrow">→</span>
                    </button>
                    <button class="setting-btn" onclick="importData()">
                        <span>📥 Importar datos</span>
                        <span class="setting-arrow">→</span>
                    </button>
                    <button class="setting-btn danger" onclick="resetData()">
                        <span>🗑️ Borrar todo</span>
                        <span class="setting-arrow">→</span>
                    </button>
                </div>
            </div>
            
            <div class="settings-section">
                <div class="settings-section-header">
                    <h3><span class="section-icon">☁️</span>Sincronización</h3>
                </div>
                <div class="cloud-status">
                    <div class="cloud-info">
                        <span class="cloud-icon">📱</span>
                        <div>
                            <p class="cloud-title">Modo local</p>
                            <p class="cloud-desc">Tus datos están guardados en este dispositivo</p>
                        </div>
                    </div>
                    <button class="btn-secondary" disabled>Próximamente</button>
                </div>
            </div>
            
            <div class="settings-section">
                <div class="about-info">
                    <p><strong>Orbit</strong> v1.0.0</p>
                    <p>Tu compañero de metas y hábitos</p>
                </div>
            </div>
        </div>
    `;
}

// ===== Calculations =====
function calculateStreak(habitId) {
    const logs = appData.habitLogs.filter(l => l.habitId === habitId).sort((a, b) => b.date.localeCompare(a.date));
    const habit = appData.habits.find(h => h.id === habitId);
    if (!habit || logs.length === 0) return 0;

    let streak = 0;
    const today = getToday();
    let checkDate = new Date(today);

    for (let i = 0; i < 365; i++) {
        const dateStr = checkDate.toISOString().split('T')[0];
        const log = logs.find(l => l.date === dateStr);

        if (log && (habit.type === 'check' ? log.value === 1 : log.value >= habit.target)) {
            streak++;
        } else if (dateStr !== today) {
            break;
        }

        checkDate.setDate(checkDate.getDate() - 1);
    }

    return streak;
}

function calculateWeekData() {
    const weekData = [0, 0, 0, 0, 0, 0, 0];
    const weekStart = new Date(getWeekStart());

    for (let i = 0; i < 7; i++) {
        const date = new Date(weekStart);
        date.setDate(date.getDate() + (i === 0 ? 6 : i - 1));
        const dateStr = date.toISOString().split('T')[0];

        const dayHabits = appData.habits.filter(h => {
            if (h.frequency === 'daily') return true;
            if (h.frequency === 'weekly' && h.days) {
                const dayOfWeek = date.getDay();
                return h.days.includes(dayOfWeek);
            }
            return false;
        });

        if (dayHabits.length === 0) {
            weekData[i] = 0;
            continue;
        }

        const completed = dayHabits.filter(h => {
            const log = appData.habitLogs.find(l => l.habitId === h.id && l.date === dateStr);
            return log && (h.type === 'check' ? log.value === 1 : log.value >= h.target);
        }).length;

        weekData[i] = Math.round((completed / dayHabits.length) * 100);
    }

    return weekData;
}

function updateStats() {
    const todayHabits = appData.habits.filter(isHabitDueToday);
    const todayDate = getToday();

    const completedToday = todayHabits.filter(h => {
        const log = appData.habitLogs.find(l => l.habitId === h.id && l.date === todayDate);
        return log && (h.type === 'check' ? log.value === 1 : log.value >= h.target);
    }).length;

    document.getElementById('stat-today').textContent = `${completedToday}/${todayHabits.length}`;

    // Calculate max streak
    let maxStreak = 0;
    appData.habits.forEach(h => {
        const streak = calculateStreak(h.id);
        if (streak > maxStreak) maxStreak = streak;
    });
    document.getElementById('stat-streak').textContent = maxStreak;

    // Calculate week percentage
    const weekData = calculateWeekData();
    const weekAvg = Math.round(weekData.reduce((a, b) => a + b, 0) / 7);
    document.getElementById('stat-week').textContent = `${weekAvg}%`;
}

// ===== CRUD Operations =====
function toggleHabit(habitId) {
    const habit = appData.habits.find(h => h.id === habitId);
    if (!habit) return;

    const today = getToday();
    const logIndex = appData.habitLogs.findIndex(l => l.habitId === habitId && l.date === today);

    if (habit.type === 'check') {
        if (logIndex >= 0) {
            appData.habitLogs[logIndex].value = appData.habitLogs[logIndex].value === 1 ? 0 : 1;
        } else {
            appData.habitLogs.push({ habitId, date: today, value: 1 });
        }
    } else {
        // For number type, increment
        if (logIndex >= 0) {
            appData.habitLogs[logIndex].value++;
        } else {
            appData.habitLogs.push({ habitId, date: today, value: 1 });
        }
    }

    saveData(appData);
    renderCurrentTab();
    showToast(habit.type === 'check' ? '¡Hábito marcado!' : '+1 registrado');
}

function toggleTask(taskId) {
    const task = appData.tasks.find(t => t.id === taskId);
    if (!task) return;

    task.status = task.status === 'done' ? 'pending' : 'done';
    saveData(appData);
    renderCurrentTab();
    showToast(task.status === 'done' ? '¡Tarea completada!' : 'Tarea reabierta');
}

function saveHabit(data) {
    if (data.id) {
        const index = appData.habits.findIndex(h => h.id === data.id);
        if (index >= 0) appData.habits[index] = { ...appData.habits[index], ...data };
    } else {
        appData.habits.push({ ...data, id: generateId() });
    }
    saveData(appData);
    closeModal();
    renderCurrentTab();
    showToast(data.id ? 'Hábito actualizado' : 'Hábito creado');
}

function saveTask(data) {
    if (data.id) {
        const index = appData.tasks.findIndex(t => t.id === data.id);
        if (index >= 0) appData.tasks[index] = { ...appData.tasks[index], ...data };
    } else {
        appData.tasks.push({ ...data, id: generateId(), status: 'pending' });
    }
    saveData(appData);
    closeModal();
    renderCurrentTab();
    showToast(data.id ? 'Tarea actualizada' : 'Tarea creada');
}

function saveGoal(data) {
    if (data.id) {
        const index = appData.goals.findIndex(g => g.id === data.id);
        if (index >= 0) appData.goals[index] = { ...appData.goals[index], ...data };
    } else {
        appData.goals.push({ ...data, id: generateId(), status: 'active', progress: 0, currentValue: 0 });
    }
    saveData(appData);
    closeModal();
    renderCurrentTab();
    showToast(data.id ? 'Meta actualizada' : 'Meta creada');
}

function saveProject(data) {
    if (data.id) {
        const index = appData.projects.findIndex(p => p.id === data.id);
        if (index >= 0) appData.projects[index] = { ...appData.projects[index], ...data };
    } else {
        appData.projects.push({ ...data, id: generateId(), status: 'active' });
    }
    saveData(appData);
    closeModal();
    renderCurrentTab();
    showToast(data.id ? 'Proyecto actualizado' : 'Proyecto creado');
}

function saveArea(data) {
    if (data.id) {
        const index = appData.areas.findIndex(a => a.id === data.id);
        if (index >= 0) appData.areas[index] = { ...appData.areas[index], ...data };
    } else {
        appData.areas.push({ ...data, id: generateId() });
    }
    saveData(appData);
    closeModal();
    renderCurrentTab();
    showToast(data.id ? 'Área actualizada' : 'Área creada');
}

function deleteArea(id) {
    if (!confirm('¿Eliminar esta área?')) return;
    appData.areas = appData.areas.filter(a => a.id !== id);
    saveData(appData);
    renderCurrentTab();
    showToast('Área eliminada');
}

function deleteProject(id) {
    if (!confirm('¿Eliminar este proyecto y sus tareas?')) return;
    appData.projects = appData.projects.filter(p => p.id !== id);
    appData.tasks = appData.tasks.filter(t => t.projectId !== id);
    saveData(appData);
    renderCurrentTab();
    showToast('Proyecto eliminado');
}

// ===== Modal Openers =====
function openHabitModal(id = null) {
    openModal('modal-habit');
    const habit = id ? appData.habits.find(h => h.id === id) : null;

    setTimeout(() => {
        const form = modalOverlay.querySelector('#form-habit');
        if (!form) return;

        form.querySelector('#habit-id').value = habit?.id || '';
        form.querySelector('#habit-name').value = habit?.name || '';
        form.querySelector('#modal-habit-title').textContent = habit ? 'Editar hábito' : 'Nuevo hábito';

        // Populate area select
        const areaSelect = form.querySelector('#habit-area');
        areaSelect.innerHTML = '<option value="">Sin área</option>' +
            appData.areas.map(a => `<option value="${a.id}" ${habit?.areaId === a.id ? 'selected' : ''}>${a.icon} ${a.name}</option>`).join('');
    }, 100);
}

function openTaskModal(id = null) {
    openModal('modal-task');
    const task = id ? appData.tasks.find(t => t.id === id) : null;

    setTimeout(() => {
        const form = modalOverlay.querySelector('#form-task');
        if (!form) return;

        form.querySelector('#task-id').value = task?.id || '';
        form.querySelector('#task-title').value = task?.title || '';
        form.querySelector('#task-description').value = task?.description || '';
        form.querySelector('#task-priority').value = task?.priority || 'medium';
        form.querySelector('#task-due').value = task?.dueDate || '';
        form.querySelector('#modal-task-title').textContent = task ? 'Editar tarea' : 'Nueva tarea';

        const projectSelect = form.querySelector('#task-project');
        projectSelect.innerHTML = '<option value="">Sin proyecto</option>' +
            appData.projects.map(p => `<option value="${p.id}" ${task?.projectId === p.id ? 'selected' : ''}>${p.icon} ${p.name}</option>`).join('');
    }, 100);
}

function openGoalModal(id = null) {
    openModal('modal-goal');
    const goal = id ? appData.goals.find(g => g.id === id) : null;

    setTimeout(() => {
        const form = modalOverlay.querySelector('#form-goal');
        if (!form) return;

        form.querySelector('#goal-id').value = goal?.id || '';
        form.querySelector('#goal-name').value = goal?.name || '';
        form.querySelector('#goal-start').value = goal?.startDate || getToday();
        form.querySelector('#goal-end').value = goal?.endDate || '';
        form.querySelector('#modal-goal-title').textContent = goal ? 'Editar meta' : 'Nueva meta';

        const areaSelect = form.querySelector('#goal-area');
        areaSelect.innerHTML = '<option value="">Sin área</option>' +
            appData.areas.map(a => `<option value="${a.id}" ${goal?.areaId === a.id ? 'selected' : ''}>${a.icon} ${a.name}</option>`).join('');
    }, 100);
}

function openProjectModal(id = null) {
    openModal('modal-project');
    const project = id ? appData.projects.find(p => p.id === id) : null;

    setTimeout(() => {
        const form = modalOverlay.querySelector('#form-project');
        if (!form) return;

        form.querySelector('#project-id').value = project?.id || '';
        form.querySelector('#project-name').value = project?.name || '';
        form.querySelector('#modal-project-title').textContent = project ? 'Editar proyecto' : 'Nuevo proyecto';

        const areaSelect = form.querySelector('#project-area');
        areaSelect.innerHTML = '<option value="">Sin área</option>' +
            appData.areas.map(a => `<option value="${a.id}" ${project?.areaId === a.id ? 'selected' : ''}>${a.icon} ${a.name}</option>`).join('');
    }, 100);
}

function openAreaModal(id = null) {
    openModal('modal-area');
    const area = id ? appData.areas.find(a => a.id === id) : null;

    setTimeout(() => {
        const form = modalOverlay.querySelector('#form-area');
        if (!form) return;

        form.querySelector('#area-id').value = area?.id || '';
        form.querySelector('#area-name').value = area?.name || '';
        form.querySelector('#modal-area-title').textContent = area ? 'Editar área' : 'Nueva área';
    }, 100);
}

function openQuickAddModal() {
    openModal('modal-quick-add');
}

// ===== Form Event Handlers =====
function setupFormEvents() {
    // Habit form
    const habitForm = modalOverlay.querySelector('#form-habit');
    if (habitForm) {
        habitForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const formData = new FormData(habitForm);
            saveHabit({
                id: habitForm.querySelector('#habit-id').value || null,
                name: habitForm.querySelector('#habit-name').value,
                areaId: habitForm.querySelector('#habit-area').value || null,
                type: formData.get('habit-type'),
                target: parseInt(habitForm.querySelector('#habit-target')?.value) || 1,
                unit: habitForm.querySelector('#habit-unit')?.value || '',
                frequency: formData.get('habit-frequency'),
                icon: habitForm.querySelector('.icon-btn.active')?.dataset.icon || '✅'
            });
        });

        // Type change handler
        habitForm.querySelectorAll('input[name="habit-type"]').forEach(radio => {
            radio.addEventListener('change', () => {
                const numberConfig = habitForm.querySelector('#number-config');
                numberConfig.classList.toggle('hidden', radio.value !== 'number');
            });
        });

        // Frequency change handler
        habitForm.querySelectorAll('input[name="habit-frequency"]').forEach(radio => {
            radio.addEventListener('change', () => {
                const daysConfig = habitForm.querySelector('#days-config');
                daysConfig.classList.toggle('hidden', radio.value !== 'weekly');
            });
        });

        // Icon buttons
        habitForm.querySelectorAll('.icon-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                habitForm.querySelectorAll('.icon-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });
    }

    // Task form
    const taskForm = modalOverlay.querySelector('#form-task');
    if (taskForm) {
        taskForm.addEventListener('submit', (e) => {
            e.preventDefault();
            saveTask({
                id: taskForm.querySelector('#task-id').value || null,
                title: taskForm.querySelector('#task-title').value,
                description: taskForm.querySelector('#task-description').value,
                projectId: taskForm.querySelector('#task-project').value || null,
                priority: taskForm.querySelector('#task-priority').value,
                dueDate: taskForm.querySelector('#task-due').value || null
            });
        });
    }

    // Goal form
    const goalForm = modalOverlay.querySelector('#form-goal');
    if (goalForm) {
        goalForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const formData = new FormData(goalForm);
            saveGoal({
                id: goalForm.querySelector('#goal-id').value || null,
                name: goalForm.querySelector('#goal-name').value,
                areaId: goalForm.querySelector('#goal-area').value || null,
                startDate: goalForm.querySelector('#goal-start').value,
                endDate: goalForm.querySelector('#goal-end').value,
                tracking: formData.get('goal-tracking'),
                targetValue: parseInt(goalForm.querySelector('#goal-target-value')?.value) || 100,
                unit: goalForm.querySelector('#goal-target-unit')?.value || '',
                icon: goalForm.querySelector('.icon-btn.active')?.dataset.icon || '🎯'
            });
        });

        // Tracking type handler
        goalForm.querySelectorAll('input[name="goal-tracking"]').forEach(radio => {
            radio.addEventListener('change', () => {
                const counterConfig = goalForm.querySelector('#goal-counter-config');
                counterConfig.classList.toggle('hidden', radio.value !== 'number');
            });
        });

        goalForm.querySelectorAll('.icon-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                goalForm.querySelectorAll('.icon-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });
    }

    // Project form
    const projectForm = modalOverlay.querySelector('#form-project');
    if (projectForm) {
        projectForm.addEventListener('submit', (e) => {
            e.preventDefault();
            saveProject({
                id: projectForm.querySelector('#project-id').value || null,
                name: projectForm.querySelector('#project-name').value,
                areaId: projectForm.querySelector('#project-area').value || null,
                icon: projectForm.querySelector('.icon-btn.active')?.dataset.icon || '📁'
            });
        });

        projectForm.querySelectorAll('.icon-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                projectForm.querySelectorAll('.icon-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });
    }

    // Area form
    const areaForm = modalOverlay.querySelector('#form-area');
    if (areaForm) {
        areaForm.addEventListener('submit', (e) => {
            e.preventDefault();
            saveArea({
                id: areaForm.querySelector('#area-id').value || null,
                name: areaForm.querySelector('#area-name').value,
                color: areaForm.querySelector('.color-pick.active')?.dataset.color || '#6366f1',
                icon: areaForm.querySelector('.icon-btn.active')?.dataset.icon || '📂'
            });
        });

        areaForm.querySelectorAll('.color-pick').forEach(btn => {
            btn.addEventListener('click', () => {
                areaForm.querySelectorAll('.color-pick').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });

        areaForm.querySelectorAll('.icon-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                areaForm.querySelectorAll('.icon-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });
    }

    // Quick add options
    modalOverlay.querySelectorAll('.quick-option').forEach(btn => {
        btn.addEventListener('click', () => {
            closeModal();
            setTimeout(() => {
                switch (btn.dataset.quick) {
                    case 'habit': openHabitModal(); break;
                    case 'task': openTaskModal(); break;
                    case 'goal': openGoalModal(); break;
                    case 'project': openProjectModal(); break;
                }
            }, 300);
        });
    });
}

// ===== Data Management =====
function exportData() {
    const dataStr = JSON.stringify(appData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orbit-backup-${getToday()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Datos exportados');
}

function importData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const imported = JSON.parse(ev.target.result);
                appData = { ...defaultData, ...imported };
                saveData(appData);
                renderCurrentTab();
                showToast('Datos importados correctamente');
            } catch (err) {
                showToast('Error al importar datos', 'error');
            }
        };
        reader.readAsText(file);
    };
    input.click();
}

function resetData() {
    if (!confirm('¿Estás seguro de borrar TODOS los datos? Esta acción no se puede deshacer.')) return;
    if (!confirm('¿REALMENTE seguro? Se perderán todos tus hábitos, tareas y metas.')) return;

    appData = { ...defaultData };
    saveData(appData);
    renderCurrentTab();
    showToast('Todos los datos han sido eliminados');
}

// ===== Initialization =====
function initApp() {
    // Hide splash after animation
    setTimeout(() => {
        document.getElementById('splash').classList.add('hide');
        document.getElementById('main-app').classList.remove('hidden');
    }, 1500);

    // Set greeting and date
    document.getElementById('greeting').textContent = getGreeting();
    document.getElementById('header-date').textContent = formatDate(new Date());

    // Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => switchTab(item.dataset.tab));
    });

    // Header buttons
    document.getElementById('btn-quick-add').addEventListener('click', openQuickAddModal);
    document.getElementById('btn-settings').addEventListener('click', () => switchTab('settings'));

    // Initial render
    renderCurrentTab();
}

// Start the app
document.addEventListener('DOMContentLoaded', initApp);

// Register Service Worker
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(err => console.log('SW registration failed:', err));
    });
}
