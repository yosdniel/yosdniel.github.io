import { SupabaseService } from '../systems/supabaseService.js';

export const FOUNDER_BACKGROUNDS = [
  {
    id: 'bg_indie',
    title: '🎸 Eks-Manajer Band Indie',
    bonusText: 'Kas Awal Rp 25 Jt • Reputasi 1.2 • Diskon Kontrak Artis 10%',
    startingCash: 25000000,
    startingRep: 1.2,
    artistDiscount: 0.10,
    sponsorBonus: 0
  },
  {
    id: 'bg_corporate',
    title: '💼 Eksekutif Marketing Korporat',
    bonusText: 'Kas Awal Rp 35 Jt • Reputasi 1.0 • Nilai Kontrak Sponsor +15%',
    startingCash: 35000000,
    startingRep: 1.0,
    artistDiscount: 0,
    sponsorBonus: 0.15
  },
  {
    id: 'bg_tech',
    title: '💻 Arsitek Platform Digital',
    bonusText: 'Kas Awal Rp 28 Jt • Reputasi 1.1 • Diskon Upgrade Web Tiket 25%',
    startingCash: 28000000,
    startingRep: 1.1,
    artistDiscount: 0,
    sponsorBonus: 0.05
  }
];

export class OnboardingUI {
  static show({ onComplete }) {
    const overlay = document.getElementById('onboarding-overlay');
    const card = document.getElementById('onboarding-card');
    if (!overlay || !card) return;

    overlay.classList.remove('hidden');
    this.renderRegisterTab(card, overlay, onComplete);
  }

  static hide() {
    const overlay = document.getElementById('onboarding-overlay');
    if (overlay) overlay.classList.add('hidden');
  }

  static renderHeader(activeMode) {
    return `
      <div class="text-center mb-5">
        <div class="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-2xl shadow-lg shadow-sky-500/25 mb-2.5">
          🎪
        </div>
        <h2 class="text-xl sm:text-2xl font-extrabold text-white tracking-tight">StageCraft 3D</h2>
        <p class="text-xs text-slate-400 mt-1">Bangun kerajaan promotor konser & festival musikmu</p>
      </div>

      <div class="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-900/90 border border-slate-800 mb-5">
        <button id="ob-switch-register" type="button" class="py-2 rounded-xl text-xs font-bold transition ${
          activeMode === 'register'
            ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow'
            : 'text-slate-400 hover:text-white'
        }">
          ✨ Daftar Agensi Baru
        </button>
        <button id="ob-switch-login" type="button" class="py-2 rounded-xl text-xs font-bold transition ${
          activeMode === 'login'
            ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow'
            : 'text-slate-400 hover:text-white'
        }">
          🔑 Lanjutkan Save (Login)
        </button>
      </div>
    `;
  }

  // FORM 1: PENDAFTARAN AGENSI BARU
  static renderRegisterTab(card, overlay, onComplete) {
    card.innerHTML = `
      ${this.renderHeader('register')}
      <form id="ob-register-form" class="space-y-3.5">
        <div>
          <label class="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
            Nama Founder / CEO
          </label>
          <input id="ob-founder-name" type="text" required maxlength="32" placeholder="Contoh: Yosua Daniel"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-700 focus:border-sky-400 focus:outline-none text-sm text-white placeholder-slate-500" />
        </div>

        <div>
          <label class="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
            Nama Agensi Promotor (EO)
          </label>
          <input id="ob-agency-name" type="text" required maxlength="36" placeholder="Contoh: Mindspace Live"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-700 focus:border-sky-400 focus:outline-none text-sm text-white placeholder-slate-500" />
          <p class="text-[11px] text-slate-400 mt-1">
            Domain Portal Tiket: <span id="ob-domain-preview" class="font-mono text-sky-400">tiket.agensi-kamu.id</span>
          </p>
        </div>

        <div>
          <label class="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
            Latar Belakang Founder
          </label>
          <div class="space-y-2">
            ${FOUNDER_BACKGROUNDS.map(
              (bg, idx) => `
              <label class="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-sky-500/50 cursor-pointer transition">
                <input type="radio" name="founder_bg" value="${bg.id}" ${idx === 0 ? 'checked' : ''} class="mt-1 accent-sky-500" />
                <div>
                  <div class="text-xs font-bold text-white">${bg.title}</div>
                  <div class="text-[11px] text-emerald-400 mt-0.5">${bg.bonusText}</div>
                </div>
              </label>
            `
            ).join('')}
          </div>
        </div>

        <p id="ob-register-error" class="hidden text-xs text-rose-400 font-medium"></p>

        <button id="ob-submit-register" type="submit"
          class="w-full py-3 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-sm font-extrabold text-white shadow-lg shadow-sky-500/25 active:scale-[0.99] transition">
          🚀 Dirikan Agensi & Mulai Karier
        </button>
      </form>
    `;

    // Switch tab ke Login
    card.querySelector('#ob-switch-login').addEventListener('click', () => {
      this.renderLoginTab(card, overlay, onComplete);
    });

    // Live preview slug domain tiket.[promotor].id
    const agencyInput = card.querySelector('#ob-agency-name');
    const domainPreview = card.querySelector('#ob-domain-preview');
    agencyInput.addEventListener('input', () => {
      const slug = SupabaseService.generateSlug(agencyInput.value) || 'agensi-kamu';
      domainPreview.textContent = `tiket.${slug}.id`;
    });

    // Submit Pendaftaran Baru
    card.querySelector('#ob-register-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const founderName = card.querySelector('#ob-founder-name').value.trim();
      const agencyName = agencyInput.value.trim();
      const selectedBgId = card.querySelector('input[name="founder_bg"]:checked')?.value || 'bg_indie';
      const errorEl = card.querySelector('#ob-register-error');
      const submitBtn = card.querySelector('#ob-submit-register');

      if (!founderName || !agencyName) {
        errorEl.textContent = 'Nama Founder dan Nama Agensi wajib diisi.';
        errorEl.classList.remove('hidden');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Menyiapkan Kantor Agensi...';
      errorEl.classList.add('hidden');

      const slug = SupabaseService.generateSlug(agencyName);
      // Cek apakah nama agensi sudah dipakai di Cloud Supabase
      const existing = await SupabaseService.loadAgencyByIdentifier(slug);
      if (existing) {
        errorEl.textContent = `Nama agensi "${agencyName}" sudah terdaftar. Gunakan nama lain atau masuk melalui tab Login.`;
        errorEl.classList.remove('hidden');
        submitBtn.disabled = false;
        submitBtn.textContent = '🚀 Dirikan Agensi & Mulai Karier';
        return;
      }

      const bgSpec = FOUNDER_BACKGROUNDS.find((b) => b.id === selectedBgId) || FOUNDER_BACKGROUNDS[0];
      const uidCode = SupabaseService.generateUidCode();

      const newAgency = {
        uidCode,
        agencySlug: slug,
        founderName,
        agencyName,
        portalDomain: `tiket.${slug}.id`,
        backgroundId: bgSpec.id,
        cash: bgSpec.startingCash,
        totalNetWorth: bgSpec.startingCash,
        reputation: bgSpec.startingRep,
        artistDiscount: bgSpec.artistDiscount,
        sponsorBonus: bgSpec.sponsorBonus,
        completedConcerts: 0,
        totalTicketsSold: 0,
        portalLevel: 0
      };

      overlay.classList.add('hidden');
      onComplete({ mode: 'NEW_AGENCY', agency: newAgency });
    });
  }

  // FORM 2: LOGIN / MUAT SAVE DARI CLOUD SUPABASE
  static renderLoginTab(card, overlay, onComplete) {
    card.innerHTML = `
      ${this.renderHeader('login')}
      <form id="ob-login-form" class="space-y-4">
        <div class="p-3 rounded-xl bg-sky-950/40 border border-sky-500/25 text-xs text-sky-200 leading-relaxed">
          Masukkan <strong>UID 6-Digit</strong> atau <strong>Slug Nama Agensi</strong> (contoh: <span class="font-mono text-sky-400">mindspace-live</span>) untuk memulihkan progres agensi dari Cloud Supabase.
        </div>

        <div>
          <label class="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
            UID 6-Digit atau Slug Agensi
          </label>
          <input id="ob-login-identifier" type="text" required placeholder="Contoh: 482910 atau mindspace-live"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-700 focus:border-sky-400 focus:outline-none text-sm font-mono text-white placeholder-slate-500" />
        </div>

        <p id="ob-login-error" class="hidden text-xs text-rose-400 font-medium"></p>

        <button id="ob-submit-login" type="submit"
          class="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/25 active:scale-[0.99] transition">
          ☁️ Muat Data Agensi dari Cloud
        </button>
      </form>
    `;

    // Switch tab ke Daftar Baru
    card.querySelector('#ob-switch-register').addEventListener('click', () => {
      this.renderRegisterTab(card, overlay, onComplete);
    });

    // Submit Login Cloud
    card.querySelector('#ob-login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const identifier = card.querySelector('#ob-login-identifier').value.trim();
      const errorEl = card.querySelector('#ob-login-error');
      const submitBtn = card.querySelector('#ob-submit-login');

      if (!identifier) return;

      submitBtn.disabled = true;
      submitBtn.textContent = 'Mencari Data di Cloud...';
      errorEl.classList.add('hidden');

      const savedPayload = await SupabaseService.loadAgencyByIdentifier(identifier);
      if (!savedPayload || !savedPayload.agency) {
        errorEl.textContent = 'Data agensi tidak ditemukan. Periksa kembali UID 6-digit atau slug agensimu.';
        errorEl.classList.remove('hidden');
        submitBtn.disabled = false;
        submitBtn.textContent = '☁️ Muat Data Agensi dari Cloud';
        return;
      }

      localStorage.setItem('stagecraft_3d_save', JSON.stringify(savedPayload));
      overlay.classList.add('hidden');
      onComplete({ mode: 'LOADED_SAVE', savedState: savedPayload });
    });
  }
}
