// Central Studio Configuration (Teams + Custom Uploaded Press Objects)
export const studioConfig = {
  teams: new Array(
    { id: 0, name: "AQUA", color: "#38bdf8" },
    { id: 1, name: "RUBY", color: "#fb7185" },
    { id: 2, name: "GOLD", color: "#fbbf24" },
    { id: 3, name: "EMERALD", color: "#34d399" }
  ),
  customPressObjects: new Array() // Stores uploaded images { name, img }
};

export function initCreatorPanel() {
  const fileInput = document.getElementById('press-upload');
  const previewCount = document.getElementById('upload-count');

  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      const files = Array.from(e.target.files).slice(0, 20);
      studioConfig.customPressObjects = new Array();

      files.forEach((file) => {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = new Image();
          img.src = ev.target.result;
          const cleanName = file.name.replace(/\.[^/.]+$/, "").toUpperCase().slice(0, 14);
          studioConfig.customPressObjects.push({
            name: cleanName || "SPECIMEN",
            img: img
          });
          previewCount.textContent = `${studioConfig.customPressObjects.length} / 20 Objects Loaded`;
        };
        reader.readAsDataURL(file);
      });
    });
  }
}

export function applyCreatorSettings() {
  for (let i = 0; i < 4; i++) {
    const nameInput = document.getElementById(`team-name-${i}`);
    const colorInput = document.getElementById(`team-color-${i}`);
    if (nameInput && nameInput.value.trim() !== "") {
      studioConfig.teams[i].name = nameInput.value.trim().toUpperCase().slice(0, 10);
    }
    if (colorInput) {
      studioConfig.teams[i].color = colorInput.value;
    }
  }
}
