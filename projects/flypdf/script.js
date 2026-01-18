const { jsPDF } = window.jspdf;

let selectedImages = [];

const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const imagesSection = document.getElementById('imagesSection');
const imagesGrid = document.getElementById('imagesGrid');
const clearBtn = document.getElementById('clearBtn');
const convertBtn = document.getElementById('convertBtn');
const loading = document.getElementById('loading');

// Upload area click
uploadArea.addEventListener('click', () => {
    fileInput.click();
});

// File input change
fileInput.addEventListener('change', (e) => {
    handleFiles(Array.from(e.target.files));
});

// Drag and drop
uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    const files = Array.from(e.dataTransfer.files).filter(file => 
        file.type.startsWith('image/')
    );
    handleFiles(files);
});

// Handle selected files
function handleFiles(files) {
    files.forEach(file => {
        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const imageData = {
                    id: Date.now() + Math.random(),
                    name: file.name,
                    size: formatFileSize(file.size),
                    dataUrl: e.target.result,
                    file: file
                };
                selectedImages.push(imageData);
                updateImagesDisplay();
            };
            reader.readAsDataURL(file);
        }
    });
}

// Format file size
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// Update images display
function updateImagesDisplay() {
    if (selectedImages.length === 0) {
        imagesSection.classList.add('hidden');
        return;
    }

    imagesSection.classList.remove('hidden');
    imagesGrid.innerHTML = '';

    selectedImages.forEach((image, index) => {
        const imageItem = document.createElement('div');
        imageItem.className = 'image-item';
        imageItem.innerHTML = `
            <img src="${image.dataUrl}" alt="${image.name}">
            <div class="image-item-info">
                <div class="image-item-name" title="${image.name}">${image.name}</div>
                <div class="image-item-size">${image.size}</div>
            </div>
            <div class="image-item-actions">
                ${index > 0 ? `
                    <button class="btn-icon btn-move-up" onclick="moveImage(${index}, -1)" title="Move up">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                            <polyline points="18 15 12 9 6 15"></polyline>
                        </svg>
                    </button>
                ` : ''}
                ${index < selectedImages.length - 1 ? `
                    <button class="btn-icon btn-move-down" onclick="moveImage(${index}, 1)" title="Move down">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                            <polyline points="6 9 12 15 18 9"></polyline>
                        </svg>
                    </button>
                ` : ''}
                <button class="btn-icon btn-remove" onclick="removeImage(${index})" title="Remove">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
            </div>
        `;
        imagesGrid.appendChild(imageItem);
    });
}

// Remove image
function removeImage(index) {
    selectedImages.splice(index, 1);
    updateImagesDisplay();
}

// Move image
function moveImage(index, direction) {
    const newIndex = index + direction;
    if (newIndex >= 0 && newIndex < selectedImages.length) {
        [selectedImages[index], selectedImages[newIndex]] = [selectedImages[newIndex], selectedImages[index]];
        updateImagesDisplay();
    }
}

// Clear all images
clearBtn.addEventListener('click', () => {
    selectedImages = [];
    updateImagesDisplay();
    fileInput.value = '';
});

// Convert to PDF
convertBtn.addEventListener('click', async () => {
    if (selectedImages.length === 0) {
        alert('Please select at least one image.');
        return;
    }

    loading.classList.remove('hidden');
    
    try {
        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
        });

        for (let i = 0; i < selectedImages.length; i++) {
            if (i > 0) {
                pdf.addPage();
            }

            const img = new Image();
            img.src = selectedImages[i].dataUrl;

            await new Promise((resolve) => {
                img.onload = () => {
                    const pdfWidth = pdf.internal.pageSize.getWidth();
                    const pdfHeight = pdf.internal.pageSize.getHeight();
                    
                    // Calculate dimensions to fit image while maintaining aspect ratio
                    const imgWidth = img.width;
                    const imgHeight = img.height;
                    const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
                    
                    const width = imgWidth * ratio;
                    const height = imgHeight * ratio;
                    
                    // Center the image
                    const x = (pdfWidth - width) / 2;
                    const y = (pdfHeight - height) / 2;
                    
                    pdf.addImage(selectedImages[i].dataUrl, 'JPEG', x, y, width, height);
                    resolve();
                };
                img.onerror = () => {
                    console.error('Error loading image:', selectedImages[i].name);
                    resolve(); // Continue with next image even if one fails
                };
            });
        }

        // Generate filename with timestamp
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
        pdf.save(`images-${timestamp}.pdf`);
        
    } catch (error) {
        console.error('Error generating PDF:', error);
        alert('An error occurred while generating the PDF. Please try again.');
    } finally {
        loading.classList.add('hidden');
    }
});

// Make functions globally available for inline onclick handlers
window.removeImage = removeImage;
window.moveImage = moveImage;

