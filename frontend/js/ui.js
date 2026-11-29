// UI Helper Functions: Toasts, Modals, Camera & GPS
const ui = {
  activeCameraStream: null,

  showToast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    if (type === 'error') icon = '⚠️';
    if (type === 'warning') icon = '🔔';

    toast.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;">
        <span>${icon}</span>
        <span>${message}</span>
      </div>
      <button style="background:none;border:none;color:white;cursor:pointer;font-size:16px;">&times;</button>
    `;

    toast.querySelector('button').onclick = () => toast.remove();
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'all 0.3s ease-out';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },

  openModal(title, bodyHtml, footerHtml = '') {
    const container = document.getElementById('modal-container');
    container.innerHTML = `
      <div class="modal-overlay" id="global-modal-overlay">
        <div class="modal-dialog">
          <div class="modal-header">
            <h3 class="modal-title">${title}</h3>
            <button class="modal-close" onclick="ui.closeModal()">&times;</button>
          </div>
          <div class="modal-body">
            ${bodyHtml}
          </div>
          ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
        </div>
      </div>
    `;

    document.getElementById('global-modal-overlay').onclick = (e) => {
      if (e.target.id === 'global-modal-overlay') {
        ui.closeModal();
      }
    };
  },

  closeModal() {
    this.stopCamera();
    const container = document.getElementById('modal-container');
    container.innerHTML = '';
  },

  showConfirm(title, message, onConfirm) {
    this.openModal(
      title,
      `<p style="font-size:14px;color:var(--text-secondary);line-height:1.6;">${message}</p>`,
      `
        <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
        <button class="btn btn-danger" id="btn-modal-confirm">Confirm</button>
      `
    );

    document.getElementById('btn-modal-confirm').onclick = () => {
      ui.closeModal();
      onConfirm();
    };
  },

  // GPS Geolocation Helper
  async getGpsPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        return reject(new Error('Geolocation is not supported by your browser.'));
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy
          });
        },
        (err) => {
          // Provide friendly message
          let msg = 'Could not retrieve GPS coordinates.';
          if (err.code === 1) msg = 'GPS Permission Denied. Please enable location services in your browser settings.';
          else if (err.code === 2) msg = 'GPS Position Unavailable. Ensure location is enabled on device.';
          else if (err.code === 3) msg = 'GPS request timed out.';
          reject(new Error(msg));
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    });
  },

  // Camera Selfie Stream
  async startCamera(videoElementId) {
    this.stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      this.activeCameraStream = stream;
      const video = document.getElementById(videoElementId);
      if (video) {
        video.srcObject = stream;
        await video.play();
      }
      return true;
    } catch (err) {
      console.warn('Camera access unavailable:', err);
      return false;
    }
  },

  captureSelfie(videoElementId) {
    const video = document.getElementById(videoElementId);
    if (!video) return null;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  },

  stopCamera() {
    if (this.activeCameraStream) {
      this.activeCameraStream.getTracks().forEach(track => track.stop());
      this.activeCameraStream = null;
    }
  }
};
