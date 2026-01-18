// Note counter for unique IDs
let noteIdCounter = 0;

// Load notes from localStorage on page load
function loadNotes() {
    const savedNotes = localStorage.getItem('stickyNotes');
    if (savedNotes) {
        const notes = JSON.parse(savedNotes);
        notes.forEach(note => {
            renderNote(note);
            // Update counter to avoid ID conflicts
            if (note.id >= noteIdCounter) {
                noteIdCounter = note.id + 1;
            }
        });
    }
}

// Save notes to localStorage
function saveNotes() {
    const notes = [];
    document.querySelectorAll('.note').forEach(noteEl => {
        notes.push({
            id: parseInt(noteEl.dataset.id),
            text: noteEl.querySelector('.note-text').textContent,
            column: noteEl.closest('.column').dataset.column,
            date: noteEl.querySelector('.note-date').textContent
        });
    });
    localStorage.setItem('stickyNotes', JSON.stringify(notes));
}

// Create a new note element
function createNoteElement(note) {
    const noteEl = document.createElement('div');
    noteEl.className = `note ${note.column}`;
    noteEl.draggable = true;
    noteEl.dataset.id = note.id;
    
    const textEl = document.createElement('div');
    textEl.className = 'note-text';
    textEl.textContent = note.text;
    
    const dateEl = document.createElement('div');
    dateEl.className = 'note-date';
    dateEl.textContent = note.date || getCurrentDate();
    
    noteEl.appendChild(textEl);
    noteEl.appendChild(dateEl);
    
    // Add drag event listeners
    noteEl.addEventListener('dragstart', handleDragStart);
    noteEl.addEventListener('dragend', handleDragEnd);
    
    return noteEl;
}

// Render a note to the appropriate column
function renderNote(note) {
    const columnMap = {
        'pending': 'pending-notes',
        'in-progress': 'in-progress-notes',
        'completed': 'completed-notes'
    };
    
    const container = document.getElementById(columnMap[note.column]);
    const noteEl = createNoteElement(note);
    container.appendChild(noteEl);
    
    // Update note classes based on column
    updateNoteClass(noteEl, note.column);
}

// Update note class based on column
function updateNoteClass(noteEl, column) {
    noteEl.classList.remove('pending', 'in-progress', 'completed');
    noteEl.classList.add(column);
}

// Get current date as string
function getCurrentDate() {
    const now = new Date();
    return now.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric', 
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// Add new note
function addNote(text, column = 'pending') {
    if (!text.trim()) return;
    
    const note = {
        id: noteIdCounter++,
        text: text.trim(),
        column: column,
        date: getCurrentDate()
    };
    
    renderNote(note);
    saveNotes();
}

// Delete note
function deleteNote(noteEl) {
    noteEl.remove();
    saveNotes();
}

// Drag and Drop handlers
let draggedElement = null;

function handleDragStart(e) {
    draggedElement = this;
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', this.outerHTML);
}

function handleDragEnd(e) {
    this.classList.remove('dragging');
    
    // Remove drag-over class from all columns and trash
    document.querySelectorAll('.column').forEach(col => {
        col.classList.remove('drag-over');
    });
    document.getElementById('trash').classList.remove('drag-over');
}

// Column drop handlers
document.querySelectorAll('.column').forEach(column => {
    column.addEventListener('dragover', function(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        this.classList.add('drag-over');
    });
    
    column.addEventListener('dragleave', function(e) {
        this.classList.remove('drag-over');
    });
    
    column.addEventListener('drop', function(e) {
        e.preventDefault();
        this.classList.remove('drag-over');
        
        if (draggedElement && this.querySelector('.notes-container')) {
            const container = this.querySelector('.notes-container');
            const columnType = this.dataset.column;
            
            // Move the note element
            container.appendChild(draggedElement);
            
            // Update note class based on new column
            updateNoteClass(draggedElement, columnType);
            
            // Save to localStorage
            saveNotes();
        }
    });
});

// Trash drop handler
const trashIcon = document.getElementById('trash');

trashIcon.addEventListener('dragover', function(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    this.classList.add('drag-over');
});

trashIcon.addEventListener('dragleave', function(e) {
    this.classList.remove('drag-over');
});

trashIcon.addEventListener('drop', function(e) {
    e.preventDefault();
    this.classList.remove('drag-over');
    
    if (draggedElement) {
        deleteNote(draggedElement);
        draggedElement = null;
    }
});

// Modal functionality
const addBtn = document.getElementById('addNoteBtn');
const modal = document.createElement('div');
modal.className = 'modal';
modal.innerHTML = `
    <div class="modal-content">
        <div class="modal-header">
            <h2>Add New Note</h2>
            <button class="close-btn" id="closeModal">&times;</button>
        </div>
        <div class="modal-body">
            <textarea id="noteText" placeholder="Enter your note here..."></textarea>
        </div>
        <div class="modal-footer">
            <button class="btn btn-secondary" id="cancelBtn">Cancel</button>
            <button class="btn btn-primary" id="saveBtn">Save</button>
        </div>
    </div>
`;
document.body.appendChild(modal);

function openModal() {
    modal.classList.add('show');
    document.getElementById('noteText').value = '';
    document.getElementById('noteText').focus();
}

function closeModal() {
    modal.classList.remove('show');
}

addBtn.addEventListener('click', openModal);

document.getElementById('closeModal').addEventListener('click', closeModal);
document.getElementById('cancelBtn').addEventListener('click', closeModal);

document.getElementById('saveBtn').addEventListener('click', function() {
    const text = document.getElementById('noteText').value;
    if (text.trim()) {
        addNote(text);
        closeModal();
    }
});

// Close modal when clicking outside
modal.addEventListener('click', function(e) {
    if (e.target === modal) {
        closeModal();
    }
});

// Allow Enter key to save (Ctrl+Enter or Cmd+Enter)
document.getElementById('noteText').addEventListener('keydown', function(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        document.getElementById('saveBtn').click();
    }
});

// Initialize: Load saved notes
loadNotes();

