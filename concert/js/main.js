import { SupabaseService } from './systems/supabaseService.js';
import { OnboardingUI } from './ui/onboardingUI.js';

function formatRupiah(amount) {
  var val = Math.round(Number(amount) || 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(val);
}

function updateHud(agency) {
  if (!agency) return;
  var elAgency = document.getElementById('hud-agency-name');
  var elFounder = document.getElementById('hud-founder-name');
  var elUid = document.getElementById('hud-uid');
  var elCash = document.getElementById('hud-cash');
  var elRep = document.getElementById('hud-reputation');

  if (elAgency) elAgency.textContent = agency.agencyName || 'Agensi EO';
  if (elFounder) elFounder.textContent = 'CEO: ' + (agency.founderName || 'Founder');
  if (elUid) elUid.textContent = 'UID: ' + (agency.uidCode || '------');
  if (elCash) elCash.textContent = formatRupiah(agency.cash || 0);
  if (elRep) elRep.textContent = '⭐ ' + Number(agency.reputation || 1.0).toFixed(1);
}

async function bootStageCraft() {
  // 1. Cek riwayat permainan di LocalStorage
  var rawLocal = localStorage.getItem('stagecraft_3d_save');
  if (rawLocal) {
    try {
      var parsed = JSON.parse(rawLocal);
      if (parsed && parsed.agency) {
        updateHud(parsed.agency);
        return;
      }
    } catch (err) {
      localStorage.removeItem('stagecraft_3d_save');
    }
  }

  // 2. Jika belum ada riwayat -> Langsung munculkan Form Daftar / Login
  OnboardingUI.show({
    onComplete: async function (result) {
      var gameState = null;

      if (result.mode === 'NEW_AGENCY') {
        gameState = {
          agency: result.agency,
          activeProject: null,
          activeLoan: null,
          claimedMissions: [],
          concertHistory: []
        };
        await SupabaseService.saveProgress(gameState);
      } else if (result.mode === 'LOADED_SAVE') {
        gameState = result.savedState;
      }

      if (gameState && gameState.agency) {
        updateHud(gameState.agency);
      }
    }
  });

  // Tombol Ganti / Reset Agensi
  var resetBtn = document.getElementById('btn-reset-save');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      if (confirm('Keluar dari agensi saat ini untuk Login atau Daftar Agensi baru?')) {
        localStorage.removeItem('stagecraft_3d_save');
        location.reload();
      }
    });
  }
}

window.addEventListener('DOMContentLoaded', bootStageCraft);
