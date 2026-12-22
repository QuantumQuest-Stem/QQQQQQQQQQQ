// ---------- SAFE STORAGE ----------
    function safeLoad(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) {
        return fallback;
      }
    }
    function safeSave(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (e) {}
    }

    function escapeHtml(str) {
      return String(str).replace(/[&<>"']/g, m => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[m]));
    }

    // ---------- TOAST ----------
    let toastTimer = null;
    function showToast(msg) {
      const t = document.getElementById('toast');
      document.getElementById('toast-text').textContent = msg;
      t.classList.remove('hidden');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
    }

    // ---------- CHART DEFAULTS ----------
    if (window.Chart) {
      Chart.defaults.color = '#d4d4d4';
      Chart.defaults.borderColor = '#262626';
    }

    // ---------- NAVIGATION ----------
    const navBtns = document.querySelectorAll('.nav-btn');
    const tabPanels = document.querySelectorAll('.tab-panel');
    const mobileNav = document.getElementById('mobile-nav');

    function switchTab(tabId) {
      tabPanels.forEach(p => p.classList.toggle('active', p.id === `tab-${tabId}`));
      navBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tabId));
      mobileNav.classList.add('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => {
        if (waterChart) waterChart.resize();
        if (energyChart) energyChart.resize();
      }, 60);
    }

    navBtns.forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
    document.querySelectorAll('.jump-btn').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.target)));
    document.getElementById('brand-home-btn').addEventListener('click', () => switchTab('overview'));
    document.getElementById('mobile-menu-btn').addEventListener('click', () => mobileNav.classList.toggle('hidden'));

    // ---------- MODULE 1: WATER SAVER ----------
    let waterChart = null;
    function updateWater() {
      const people = Number(document.getElementById('w-people').value) || 1;
      const showerMin = Number(document.getElementById('w-shower').value) || 1;
      const laundryLoads = Number(document.getElementById('w-laundry').value) || 0;
      const aerator = document.getElementById('w-aerator').checked;
      const roof = Math.max(0, Number(document.getElementById('w-roof').value) || 0);
      const rain = Math.max(0, Number(document.getElementById('w-rain').value) || 0);
      const coeff = Number(document.getElementById('w-coeff').value) || 0.85;

      let bonusSaved = 0;
      document.querySelectorAll('.w-tip:checked').forEach(cb => {
        bonusSaved += Number(cb.dataset.liters) || 0;
      });
      document.getElementById('w-bonus-saved').textContent = `+${bonusSaved} L/day saved`;

      document.getElementById('w-people-val').textContent = people;
      document.getElementById('w-shower-val').textContent = `${showerMin} min`;
      document.getElementById('w-laundry-val').textContent = `${laundryLoads} load${laundryLoads === 1 ? '' : 's'}`;

      const flowFactor = aerator ? 0.65 : 1.0;
      const showerL = Math.round(people * showerMin * 9 * flowFactor);
      const laundryL = Math.round((laundryLoads * 60) / 7);
      const domesticL = Math.round(people * 45 * (aerator ? 0.88 : 1.0));
      const dailyTotal = Math.max(0, showerL + laundryL + domesticL - bonusSaved);

      const harvestL = Math.round(roof * rain * coeff);
      const daysCovered = dailyTotal > 0 ? Math.min(365, Math.round(harvestL / dailyTotal)) : 0;

      document.getElementById('w-daily').textContent = `${dailyTotal.toLocaleString()} L`;
      document.getElementById('w-per-person').textContent = `${Math.round(dailyTotal / people).toLocaleString()} L / person`;
      document.getElementById('w-harvest').textContent = `${harvestL.toLocaleString()} L`;
      document.getElementById('w-days').textContent = `${daysCovered} days`;
      document.getElementById('kpi-rain').textContent = `${harvestL.toLocaleString()} L/yr`;

      if (window.Chart) {
      const ctx = document.getElementById('waterChart').getContext('2d');
      const data = [showerL, laundryL, domesticL];
      if (!waterChart) {
        waterChart = new Chart(ctx, {
          type: 'doughnut',
          data: {
            labels: ['Showers', 'Laundry', 'Cooking & Cleaning'],
            datasets: [{
              data,
              backgroundColor: ['#38bdf8', '#10b981', '#525252'],
              borderWidth: 2,
              borderColor: '#0d0d0d'
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'bottom' } }
          }
        });
      } else {
        waterChart.data.datasets[0].data = data;
        waterChart.update();
      }
      }
    }

    ['w-people', 'w-shower', 'w-laundry', 'w-aerator', 'w-roof', 'w-rain', 'w-coeff'].forEach(id => {
      document.getElementById(id).addEventListener('input', updateWater);
      document.getElementById(id).addEventListener('change', updateWater);
    });
    const WATER_TIPS_KEY = 'qq_water_tips_v1';
    const savedTips = safeLoad(WATER_TIPS_KEY, []);
    document.querySelectorAll('.w-tip').forEach((cb, i) => {
      if (savedTips.includes(i)) cb.checked = true;
      cb.addEventListener('change', () => {
        const checkedIdx = [];
        document.querySelectorAll('.w-tip').forEach((box, idx) => {
          if (box.checked) checkedIdx.push(idx);
        });
        safeSave(WATER_TIPS_KEY, checkedIdx);
        updateWater();
      });
    });

    // ---------- MODULE 2: ELECTRICITY USAGE TRACKER ----------
    const ELEC_KEY = 'qq_appliances_v1';
    const DEFAULT_APPLIANCES = [
      { id: 1, name: 'Air Conditioner (1.5T)', watts: 1500, qty: 1, hrs: 4 },
      { id: 2, name: 'Refrigerator', watts: 150, qty: 1, hrs: 12 },
      { id: 3, name: 'Ceiling Fan', watts: 70, qty: 3, hrs: 8 },
      { id: 4, name: 'LED Lights', watts: 9, qty: 6, hrs: 5 },
      { id: 5, name: 'Laptop / PC', watts: 65, qty: 2, hrs: 6 },
      { id: 6, name: 'Wi-Fi Router', watts: 12, qty: 1, hrs: 24 }
    ];
    let appliances = safeLoad(ELEC_KEY, DEFAULT_APPLIANCES);
    let energyChart = null;

    function updateElectricity() {
      const tariff = Math.max(0, Number(document.getElementById('e-tariff').value) || 0);
      const list = document.getElementById('e-list');

      let totalMonthlyKwh = 0;
      let topItem = null;
      let topKwh = -1;

      const itemsWithKwh = appliances.map(a => {
        const monthlyKwh = (a.watts * a.qty * a.hrs * 30) / 1000;
        totalMonthlyKwh += monthlyKwh;
        if (monthlyKwh > topKwh) {
          topKwh = monthlyKwh;
          topItem = a;
        }
        return { ...a, monthlyKwh };
      });

      const dailyKwh = totalMonthlyKwh / 30;
      const monthlyCost = totalMonthlyKwh * tariff;
      const monthlyCo2 = totalMonthlyKwh * 0.71;

      document.getElementById('e-daily-kwh').textContent = `${dailyKwh.toFixed(1)} kWh`;
      document.getElementById('e-monthly-kwh').textContent = `${Math.round(totalMonthlyKwh).toLocaleString()} kWh`;
      document.getElementById('e-monthly-cost').textContent = `₹${Math.round(monthlyCost).toLocaleString()}`;
      document.getElementById('e-monthly-co2').textContent = `${Math.round(monthlyCo2).toLocaleString()} kg`;
      document.getElementById('kpi-elec').textContent = `₹${Math.round(monthlyCost).toLocaleString()}/mo`;
      document.getElementById('kpi-elec-kwh').textContent = `${Math.round(totalMonthlyKwh).toLocaleString()} kWh tracked`;
      document.getElementById('e-top-drain').textContent = topItem ? `Top drain: ${topItem.name} (${topKwh.toFixed(1)} kWh)` : 'Top drain: —';

      if (itemsWithKwh.length === 0) {
        list.innerHTML = `<div class="p-6 text-center text-sm text-neutral-500 rounded-xl border border-neutral-800 bg-neutral-900">No appliances added yet. Use the form above!</div>`;
      } else {
        list.innerHTML = itemsWithKwh.map(a => `
          <div class="p-3 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
            <div class="min-w-0 flex-1">
              <div class="text-sm font-semibold text-white truncate">${escapeHtml(a.name)}</div>
              <div class="text-[11px] text-neutral-400">${a.watts}W × ${a.qty} unit(s) · <span class="text-amber-400 font-semibold">${a.monthlyKwh.toFixed(1)} kWh/mo</span> (₹${Math.round(a.monthlyKwh * tariff)})</div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <label class="text-[11px] text-neutral-500">Hrs/day</label>
              <input type="number" min="0" max="24" step="0.5" value="${a.hrs}" data-hrs-id="${a.id}" class="w-16 px-2 py-1 rounded text-xs">
              <button type="button" data-del-elec="${a.id}" aria-label="Remove appliance" class="p-1.5 rounded-lg text-neutral-500 hover:text-red-400 hover:bg-red-500/10">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/></svg>
              </button>
            </div>
          </div>
        `).join('');

        list.querySelectorAll('[data-hrs-id]').forEach(inp => {
          inp.addEventListener('change', () => {
            const id = Number(inp.dataset.hrsId);
            const item = appliances.find(x => x.id === id);
            if (item) {
              item.hrs = Math.max(0, Math.min(24, Number(inp.value) || 0));
              safeSave(ELEC_KEY, appliances);
              updateElectricity();
            }
          });
        });
        list.querySelectorAll('[data-del-elec]').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = Number(btn.dataset.delElec);
            appliances = appliances.filter(x => x.id !== id);
            safeSave(ELEC_KEY, appliances);
            updateElectricity();
            showToast('Appliance removed');
          });
        });
      }

      if (window.Chart) {
      const ctx = document.getElementById('energyChart').getContext('2d');
      const labels = itemsWithKwh.map(a => a.name.length > 14 ? a.name.slice(0, 14) + '…' : a.name);
      const values = itemsWithKwh.map(a => Number(a.monthlyKwh.toFixed(1)));
      if (!energyChart) {
        energyChart = new Chart(ctx, {
          type: 'bar',
          data: {
            labels,
            datasets: [{
              label: 'kWh / month',
              data: values,
              backgroundColor: '#10b981',
              borderRadius: 6
            }]
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            scales: { x: { beginAtZero: true } },
            plugins: { legend: { display: false } }
          }
        });
      } else {
        energyChart.data.labels = labels;
        energyChart.data.datasets[0].data = values;
        energyChart.update();
      }
      }
    }

    document.getElementById('e-tariff').addEventListener('input', updateElectricity);
    document.getElementById('e-form').addEventListener('submit', e => {
      e.preventDefault();
      const name = document.getElementById('e-name').value.trim();
      const watts = Number(document.getElementById('e-watts').value) || 0;
      const qty = Number(document.getElementById('e-qty').value) || 1;
      const hrs = Number(document.getElementById('e-hrs').value) || 0;
      if (!name || watts <= 0) return;
      appliances.unshift({ id: Date.now(), name, watts, qty, hrs });
      safeSave(ELEC_KEY, appliances);
      document.getElementById('e-name').value = '';
      updateElectricity();
      showToast('Appliance added to tracker');
    });
    document.getElementById('e-reset-btn').addEventListener('click', () => {
      appliances = DEFAULT_APPLIANCES.map(a => ({ ...a }));
      safeSave(ELEC_KEY, appliances);
      updateElectricity();
      showToast('Default appliances restored');
    });

    // ---------- MODULE 3: WASTE MANAGER + CAMERA SCANNER ----------
    const WASTE_ITEMS = [
      { name: 'Plastic Bottle', keywords: ['plastic', 'bottle', 'pet', 'soda', 'water bottle'], cat: 'Dry Recyclable', bin: 'Blue Bin (Dry)', about: 'PET or HDPE plastic container commonly used for water and beverages.', steps: ['Empty any leftover liquid.', 'Rinse lightly and crush flat to save space.', 'Place in the Dry Recyclable (Blue) bin.'] },
      { name: 'Banana Peel', keywords: ['banana', 'peel', 'fruit', 'apple', 'orange', 'mango', 'vegetable'], cat: 'Wet / Organic', bin: 'Green Bin (Wet)', about: 'Biodegradable fruit waste rich in potassium and organic nutrients.', steps: ['Separate from any plastic stickers or wrappers.', 'Place in the Wet / Organic (Green) bin.', 'Ideal for composting into garden soil.'] },
      { name: 'AA Battery', keywords: ['battery', 'batteries', 'cell', 'duracell', 'lithium'], cat: 'Hazardous', bin: 'Hazardous Drop-off', about: 'Contains heavy metals and chemicals that can leak into soil and groundwater.', steps: ['Do NOT throw in regular household trash.', 'Store in a cool dry container.', 'Drop off at an authorized battery or hazardous waste collection point.'] },
      { name: 'Phone Charger', keywords: ['charger', 'cable', 'wire', 'usb', 'earphone', 'headphone', 'phone', 'laptop', 'electronic'], cat: 'E-Waste', bin: 'E-Waste Centre', about: 'Electronic accessory containing recoverable copper wire and circuit components.', steps: ['Bundle the cable neatly.', 'Keep away from wet waste.', 'Submit to an authorized e-waste recycling drive or store drop box.'] },
      { name: 'Glass Jar', keywords: ['glass', 'jar', 'bottle glass', 'pickle'], cat: 'Dry Recyclable', bin: 'Blue Bin (Dry)', about: '100% endlessly recyclable material when kept clean and uncontaminated.', steps: ['Rinse out food residue.', 'Separate metal lids (also recyclable).', 'Wrap broken glass safely in newspaper before disposal.'] },
      { name: 'Paper / Cardboard', keywords: ['paper', 'cardboard', 'box', 'newspaper', 'notebook', 'carton', 'cup'], cat: 'Dry Recyclable', bin: 'Blue Bin (Dry)', about: 'Clean paper fibers can be repulped and recycled multiple times.', steps: ['Keep completely dry and grease-free.', 'Flatten boxes before placing in the Blue bin.', 'Heavily oily pizza boxes go in Wet/Compost instead.'] },
      { name: 'Tea Leaves & Coffee Grounds', keywords: ['tea', 'coffee', 'grounds', 'leaves'], cat: 'Wet / Organic', bin: 'Green Bin (Wet)', about: 'Organic kitchen waste that adds nitrogen to compost.', steps: ['Remove paper/staple tea bags if synthetic.', 'Add directly to the Green compost bin.'] },
      { name: 'Broken CFL / Tube Light', keywords: ['cfl', 'bulb', 'tube', 'lamp', 'fluorescent'], cat: 'Hazardous', bin: 'Hazardous Drop-off', about: 'Fluorescent lamps contain trace amounts of mercury vapor.', steps: ['Avoid touching broken shards bare-handed.', 'Wrap securely in cardboard/paper.', 'Hand over to hazardous/e-waste collection only.'] },
      { name: 'Expired Medicines', keywords: ['medicine', 'tablet', 'pill', 'syrup', 'pharma', 'drug'], cat: 'Hazardous', bin: 'Pharmacy Take-Back', about: 'Pharmaceutical waste can contaminate water systems if flushed or trashed.', steps: ['Do NOT flush down sinks or toilets.', 'Return to a pharmacy or medical waste take-back program.'] },
      { name: 'Aluminum Can / Foil', keywords: ['can', 'soda can', 'aluminum', 'foil', 'tin', 'metal'], cat: 'Dry Recyclable', bin: 'Blue Bin (Dry)', about: 'Recycling aluminum uses far less energy than producing new metal.', steps: ['Rinse clean of food or beverage.', 'Place in the Dry Recyclable (Blue) bin.'] },
      { name: 'Eggshells', keywords: ['egg', 'eggshell', 'leftover', 'rice', 'food'], cat: 'Wet / Organic', bin: 'Green Bin (Wet)', about: 'Calcium-rich organic waste suitable for composting.', steps: ['Crush lightly to help them break down faster.', 'Dispose in the Green (Wet) bin.'] },
      { name: 'Milk Packet / Tetra Pak', keywords: ['milk', 'packet', 'tetra', 'pouch'], cat: 'Dry Recyclable', bin: 'Blue Bin (Dry)', about: 'Multi-layer laminated packaging that is recyclable when clean and dry.', steps: ['Snip open cleanly without cutting off a tiny corner.', 'Rinse with water and let dry.', 'Place in Dry Recyclable bin.'] }
    ];

    const CAT_BADGE = {
      'Wet / Organic': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
      'Dry Recyclable': 'bg-sky-500/15 text-sky-300 border-sky-500/40',
      'E-Waste': 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40',
      'Hazardous': 'bg-red-500/15 text-red-300 border-red-500/40'
    };

    const SCAN_COUNT_KEY = 'qq_scan_count_v1';
    let scanCount = safeLoad(SCAN_COUNT_KEY, 0);
    document.getElementById('kpi-scanned').textContent = scanCount;

    function incrementScanCount() {
      scanCount++;
      safeSave(SCAN_COUNT_KEY, scanCount);
      document.getElementById('kpi-scanned').textContent = scanCount;
    }

    function showScanResult(item, sourceNote) {
      document.getElementById('scan-badge').textContent = item.cat;
      document.getElementById('scan-badge').className = `px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${CAT_BADGE[item.cat] || 'bg-neutral-800 text-neutral-300 border-neutral-700'}`;
      document.getElementById('scan-item-title').textContent = `${item.name} → ${item.bin}`;
      document.getElementById('scan-item-about').textContent = item.about;
      const stepsEl = document.getElementById('scan-item-steps');
      stepsEl.innerHTML = `<div class="font-semibold text-white mb-1">Correct Disposal Steps:</div>` +
        item.steps.map(s => `<div class="flex items-start gap-2"><span class="text-emerald-400">•</span><span>${escapeHtml(s)}</span></div>`).join('');
      stepsEl.classList.remove('hidden');
      const metaEl = document.getElementById('scan-item-meta');
      metaEl.textContent = sourceNote || '';
      metaEl.classList.toggle('hidden', !sourceNote);
      incrementScanCount();
    }

    function matchWasteByText(rawText) {
      const q = rawText.trim().toLowerCase();
      if (!q) return null;
      let match = WASTE_ITEMS.find(item => item.name.toLowerCase().includes(q) || q.includes(item.name.toLowerCase()));
      if (!match) {
        match = WASTE_ITEMS.find(item => item.keywords.some(k => q.includes(k) || k.includes(q)));
      }
      if (match) return match;
      return {
        name: rawText.trim(),
        cat: 'Dry Recyclable',
        bin: 'Check Local Bin',
        about: 'No exact match found in the built-in guide yet. Keep it clean and check for a recycling symbol, battery/electronics mark, or organic material.',
        steps: ['If it is food/plant matter → Green Bin (Wet).', 'If it is clean paper/plastic/metal/glass → Blue Bin (Dry).', 'If it uses batteries or wires → E-Waste / Hazardous drop-off.']
      };
    }

    // Simple visual color heuristic on a captured canvas image (works 100% offline/sandbox!)
    function analyzeCanvasFallback(canvasEl) {
      const ctx = canvasEl.getContext('2d');
      const w = canvasEl.width;
      const h = canvasEl.height;
      const data = ctx.getImageData(0, 0, w, h).data;
      let r = 0, g = 0, b = 0, n = 0;
      const step = Math.max(1, Math.floor(data.length / (4 * 800)));
      for (let i = 0; i < data.length; i += 4 * step) {
        r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
      }
      r /= n; g /= n; b /= n;
      if (g > r * 1.12 && g > b * 1.12) return { item: WASTE_ITEMS[1], note: 'Matched organic/green tones via on-device scanner (verify below or type exact item name).' };
      if (b > r * 1.12 && b > g * 1.05) return { item: WASTE_ITEMS[0], note: 'Matched cool blue/clear tones via on-device scanner (likely plastic/glass — verify or type exact name).' };
      if (r > g * 1.15 && r > b * 1.15) return { item: WASTE_ITEMS[2], note: 'Detected warm/metallic contrast — double-check if it is a battery, food wrapper, or container.' };
      return { item: WASTE_ITEMS[5], note: 'Analyzed photo frame. For exact classification, type the item name in the box below.' };
    }

    let mediaStream = null;
    const camVideo = document.getElementById('cam-video');
    const camPreview = document.getElementById('cam-preview');
    const camCanvas = document.getElementById('cam-canvas');
    const camPlaceholder = document.getElementById('cam-placeholder');
    const scanOverlay = document.getElementById('scan-overlay');
    const camStatus = document.getElementById('cam-status');
    const btnStart = document.getElementById('btn-cam-start');
    const btnCapture = document.getElementById('btn-cam-capture');
    const btnStop = document.getElementById('btn-cam-stop');

    function stopCamera() {
      if (mediaStream) {
        mediaStream.getTracks().forEach(t => t.stop());
        mediaStream = null;
      }
      camVideo.srcObject = null;
      camVideo.classList.add('hidden');
      scanOverlay.classList.add('hidden');
      btnCapture.classList.add('hidden');
      btnStop.classList.add('hidden');
      btnStart.classList.remove('hidden');
      if (camPreview.classList.contains('hidden')) camPlaceholder.classList.remove('hidden');
      camStatus.textContent = 'Camera Stopped';
    }

    const btnClear = document.getElementById('btn-cam-clear');
    btnClear.addEventListener('click', () => {
      stopCamera();
      camPreview.src = '';
      camPreview.classList.add('hidden');
      camPlaceholder.classList.remove('hidden');
      btnClear.classList.add('hidden');
      camStatus.textContent = 'Camera Idle';
      document.getElementById('cam-upload').value = '';
    });

    btnStart.addEventListener('click', async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        camStatus.textContent = 'Camera Unavailable';
        showToast('Camera API not supported here — use Upload Photo or Quick Identify.');
        return;
      }
      try {
        camStatus.textContent = 'Requesting camera…';
        mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        camVideo.srcObject = mediaStream;
        camVideo.classList.remove('hidden');
        camPreview.classList.add('hidden');
        camPlaceholder.classList.add('hidden');
        scanOverlay.classList.remove('hidden');
        btnStart.classList.add('hidden');
        btnCapture.classList.remove('hidden');
        btnStop.classList.remove('hidden');
        camStatus.textContent = 'Live Camera Active';
      } catch (err) {
        camStatus.textContent = 'Permission Blocked';
        showToast('Camera blocked — upload a photo or use Quick Identify below.');
      }
    });

    btnStop.addEventListener('click', stopCamera);

    btnCapture.addEventListener('click', () => {
      if (!mediaStream) return;
      camCanvas.width = camVideo.videoWidth || 640;
      camCanvas.height = camVideo.videoHeight || 360;
      camCanvas.getContext('2d').drawImage(camVideo, 0, 0, camCanvas.width, camCanvas.height);
      const dataUrl = camCanvas.toDataURL('image/jpeg', 0.85);
      camPreview.src = dataUrl;
      camPreview.classList.remove('hidden');
      camVideo.classList.add('hidden');
      scanOverlay.classList.add('hidden');
      camStatus.textContent = 'Frame Captured';
      btnClear.classList.remove('hidden');
      const result = analyzeCanvasFallback(camCanvas);
      showScanResult(result.item, result.note);
      showToast('Frame scanned!');
    });

    document.getElementById('cam-upload').addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
          camCanvas.width = Math.min(480, img.width);
          camCanvas.height = Math.round((camCanvas.width / img.width) * img.height);
          camCanvas.getContext('2d').drawImage(img, 0, 0, camCanvas.width, camCanvas.height);
          stopCamera();
          camPreview.src = ev.target.result;
          camPreview.classList.remove('hidden');
          camPlaceholder.classList.add('hidden');
          camStatus.textContent = 'Photo Analyzed';
          btnClear.classList.remove('hidden');
          const fnameMatch = matchWasteByText(file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '));
          if (fnameMatch && fnameMatch.bin !== 'Check Local Bin') {
            showScanResult(fnameMatch, `Identified from uploaded photo "${file.name}".`);
          } else {
            const res = analyzeCanvasFallback(camCanvas);
            showScanResult(res.item, res.note);
          }
          showToast('Photo scanned!');
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('btn-manual-scan').addEventListener('click', () => {
      const val = document.getElementById('scan-label-input').value.trim();
      if (!val) return;
      const item = matchWasteByText(val);
      if (item) {
        showScanResult(item, 'Matched from Waste Manager database.');
        showToast(`Identified: ${item.name}`);
      }
    });
    document.getElementById('scan-label-input').addEventListener('keydown', e => {
      if (e.key === 'Enter') document.getElementById('btn-manual-scan').click();
    });
    document.querySelectorAll('.sq-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = matchWasteByText(btn.dataset.item);
        if (item) showScanResult(item, 'Quick sample scan.');
      });
    });

    // Waste mode switching
    const wScannerBtn = document.getElementById('waste-mode-scanner');
    const wGuideBtn = document.getElementById('waste-mode-guide');
    const wQuizBtn = document.getElementById('waste-mode-quiz');
    function setWasteMode(mode) {
      document.getElementById('waste-scanner-view').classList.toggle('hidden', mode !== 'scanner');
      document.getElementById('waste-guide-view').classList.toggle('hidden', mode !== 'guide');
      document.getElementById('waste-quiz-view').classList.toggle('hidden', mode !== 'quiz');
      const setCls = (btn, active) => {
        btn.className = active
          ? 'px-3.5 py-1.5 rounded-lg text-sm font-semibold bg-emerald-600 text-white'
          : 'px-3.5 py-1.5 rounded-lg text-sm font-semibold text-neutral-300';
      };
      setCls(wScannerBtn, mode === 'scanner');
      setCls(wGuideBtn, mode === 'guide');
      setCls(wQuizBtn, mode === 'quiz');
      if (mode === 'guide') renderWasteGuide();
      if (mode === 'quiz') startQuiz();
    }
    wScannerBtn.addEventListener('click', () => setWasteMode('scanner'));
    wGuideBtn.addEventListener('click', () => setWasteMode('guide'));
    wQuizBtn.addEventListener('click', () => setWasteMode('quiz'));

    // Waste Guide
    let activeWasteCat = 'All';
    function renderWasteGuide() {
      const q = document.getElementById('waste-search').value.trim().toLowerCase();
      const filtered = WASTE_ITEMS.filter(item => {
        const matchCat = activeWasteCat === 'All' || item.cat === activeWasteCat;
        const matchQ = !q || item.name.toLowerCase().includes(q) || item.about.toLowerCase().includes(q);
        return matchCat && matchQ;
      });
      const grid = document.getElementById('waste-grid');
      if (filtered.length === 0) {
        grid.innerHTML = `<div class="col-span-full card p-6 text-center text-sm text-neutral-500">No items match "${escapeHtml(q)}".</div>`;
        return;
      }
      grid.innerHTML = filtered.map(item => `
        <div class="card p-4 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <h3 class="font-bold text-white text-sm">${escapeHtml(item.name)}</h3>
            <span class="px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${CAT_BADGE[item.cat]}">${item.cat}</span>
          </div>
          <p class="text-xs text-neutral-400">${escapeHtml(item.about)}</p>
          <div class="text-[11px] text-emerald-400 font-medium">Bin: ${escapeHtml(item.bin)}</div>
        </div>
      `).join('');
    }
    document.getElementById('waste-search').addEventListener('input', renderWasteGuide);
    document.querySelectorAll('.wf-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeWasteCat = btn.dataset.cat;
        document.querySelectorAll('.wf-btn').forEach(b => {
          b.className = b === btn
            ? 'wf-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white'
            : 'wf-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-neutral-800 text-neutral-300';
        });
        renderWasteGuide();
      });
    });

    // Waste Quiz
    const quizCats = ['Wet / Organic', 'Dry Recyclable', 'E-Waste', 'Hazardous'];
    let quizDeck = [], quizIdx = 0, quizScore = 0, quizAnswered = false;
    function startQuiz() {
      quizDeck = [...WASTE_ITEMS].sort(() => Math.random() - 0.5).slice(0, 5);
      quizIdx = 0; quizScore = 0;
      document.getElementById('quiz-body').classList.remove('hidden');
      document.getElementById('quiz-complete').classList.add('hidden');
      renderQuizQ();
    }
    function renderQuizQ() {
      quizAnswered = false;
      const item = quizDeck[quizIdx];
      document.getElementById('quiz-progress').textContent = `Question ${quizIdx + 1} of ${quizDeck.length}`;
      document.getElementById('quiz-score').textContent = `Score: ${quizScore}`;
      document.getElementById('quiz-item-name').textContent = item.name;
      const fb = document.getElementById('quiz-feedback');
      fb.classList.add('hidden');
      document.getElementById('quiz-next-btn').classList.add('hidden');
      const opts = document.getElementById('quiz-options');
      opts.innerHTML = quizCats.map(cat => `
        <button type="button" data-answer="${cat}" class="quiz-opt px-4 py-3 rounded-xl border border-neutral-700 bg-neutral-900 hover:bg-neutral-800 text-sm font-semibold text-white transition text-left">${cat}</button>
      `).join('');
      opts.querySelectorAll('.quiz-opt').forEach(btn => {
        btn.addEventListener('click', () => {
          if (quizAnswered) return;
          quizAnswered = true;
          const ok = btn.dataset.answer === item.cat;
          if (ok) quizScore++;
          document.getElementById('quiz-score').textContent = `Score: ${quizScore}`;
          fb.classList.remove('hidden', 'bg-emerald-500/15', 'text-emerald-300', 'bg-red-500/15', 'text-red-300');
          fb.classList.add(ok ? 'bg-emerald-500/15' : 'bg-red-500/15', ok ? 'text-emerald-300' : 'text-red-300');
          fb.textContent = ok ? `Correct! ${item.bin}. ${item.steps[0]}` : `Not quite — it goes in ${item.cat} (${item.bin}).`;
          document.getElementById('quiz-next-btn').classList.remove('hidden');
          document.getElementById('quiz-next-btn').textContent = quizIdx === quizDeck.length - 1 ? 'See Results' : 'Next Item';
        });
      });
    }
    document.getElementById('quiz-next-btn').addEventListener('click', () => {
      if (quizIdx < quizDeck.length - 1) { quizIdx++; renderQuizQ(); }
      else {
        document.getElementById('quiz-body').classList.add('hidden');
        document.getElementById('quiz-complete').classList.remove('hidden');
        document.getElementById('quiz-final-score').textContent = `${quizScore} / ${quizDeck.length}`;
        document.getElementById('quiz-final-msg').textContent = quizScore >= 4 ? 'Sharp sorting instincts!' : 'Good try — review the Guide tab for tricky items.';
      }
    });
    document.getElementById('quiz-restart-btn').addEventListener('click', startQuiz);

    // ---------- MODULE 4: EMERGENCY HELP ----------
    const AID_GUIDES = {
      burns: ['Move away from the heat source safely.', 'Cool the burn under cool (not ice-cold) running water for 10–20 minutes.', 'Do NOT apply ice, toothpaste, or butter.', 'Cover loosely with a clean, non-stick cloth and seek medical care for severe burns.'],
      bleeding: ['Call 102/108 or 112 if bleeding is heavy or won’t stop.', 'Apply firm, direct pressure with a clean cloth or sterile gauze.', 'Elevate the injured limb above heart level if possible.', 'Do NOT remove soaked cloths; add fresh layers on top.'],
      choking: ['Ask if the person can speak or cough.', 'If they cannot breathe or speak, call 112 immediately.', 'Give 5 firm back blows between the shoulder blades, followed by 5 abdominal thrusts (for adults/older children).', 'Repeat until the object clears or emergency help arrives.'],
      fire: ['Alert everyone nearby and call Fire & Rescue (101) immediately.', 'Evacuate using stairs — NEVER use elevators.', 'Stay low under smoke and cover mouth/nose with a damp cloth.', 'Do NOT re-enter a burning building.'],
      earthquake: ['Drop, Cover, and Hold On under a sturdy table or desk.', 'Stay away from glass windows, shelves, and heavy fixtures.', 'If outdoors, move to an open area away from buildings and wires.', 'After shaking stops, check for injuries and gas leaks (1906).'],
      gas: ['Do NOT switch on/off lights, fans, or any electrical switches.', 'Extinguish any open flames immediately and open doors and windows.', 'Turn off the LPG cylinder regulator valve and move outside.', 'From a safe distance outside, call the LPG Gas Leak Helpline (1906) or Fire (101).'],
      accident: ['Ensure your own safety first; move away from active traffic if possible.', 'Call 112 or Ambulance (102 / 108) right away and share your exact landmark.', 'Do NOT move a seriously injured person unless there is immediate danger (like fire).', 'Apply gentle pressure to heavy bleeding with a clean cloth until help arrives.']
    };

    function renderAid(key) {
      const steps = AID_GUIDES[key] || AID_GUIDES.burns;
      document.getElementById('aid-content').innerHTML = steps.map((s, i) => `
        <div class="flex items-start gap-3">
          <span class="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">${i + 1}</span>
          <span>${escapeHtml(s)}</span>
        </div>
      `).join('');
    }
    document.querySelectorAll('.aid-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.aid-btn').forEach(b => {
          b.className = b === btn
            ? 'aid-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white'
            : 'aid-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-neutral-800 text-neutral-300';
        });
        renderAid(btn.dataset.aid);
      });
    });

    // ICE Contacts
    const ICE_KEY = 'qq_ice_contacts_v1';
    let iceContacts = safeLoad(ICE_KEY, [
      { id: 1, name: 'Family Contact (Example)', phone: '112' }
    ]);

    function renderIce() {
      const el = document.getElementById('ice-list');
      if (iceContacts.length === 0) {
        el.innerHTML = `<div class="text-xs text-neutral-500 text-center py-3">No personal contacts saved yet.</div>`;
        return;
      }
      el.innerHTML = iceContacts.map(c => `
        <div class="p-3 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-sm font-semibold text-white truncate">${escapeHtml(c.name)}</div>
            <a href="tel:${encodeURIComponent(c.phone)}" class="text-xs text-emerald-400 hover:underline">${escapeHtml(c.phone)}</a>
          </div>
          <button type="button" data-del-ice="${c.id}" aria-label="Delete contact" class="p-1.5 rounded-lg text-neutral-500 hover:text-red-400 hover:bg-red-500/10">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/></svg>
          </button>
        </div>
      `).join('');
      el.querySelectorAll('[data-del-ice]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.delIce);
          iceContacts = iceContacts.filter(x => x.id !== id);
          safeSave(ICE_KEY, iceContacts);
          renderIce();
          showToast('Contact removed');
        });
      });
    }

    document.getElementById('ice-form').addEventListener('submit', e => {
      e.preventDefault();
      const name = document.getElementById('ice-name').value.trim();
      const phone = document.getElementById('ice-phone').value.trim();
      if (!name || !phone) return;
      iceContacts.unshift({ id: Date.now(), name, phone });
      safeSave(ICE_KEY, iceContacts);
      document.getElementById('ice-name').value = '';
      document.getElementById('ice-phone').value = '';
      renderIce();
      showToast('Emergency contact saved');
    });

    // ---------- INIT ----------
    window.addEventListener('DOMContentLoaded', () => {
      updateWater();
      updateElectricity();
      renderWasteGuide();
      renderAid('burns');
      renderIce();
    });
