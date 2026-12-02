function BankingSystem() {}

BankingSystem.takeLoan = function (gameState, bankOffer) {
  var agency = gameState.agency;
  if (gameState.activeLoan) {
    return {
      success: false,
      message: 'Lunasi pinjaman aktif terlebih dahulu sebelum mengajukan kredit baru.'
    };
  }
  if (agency.reputation < bankOffer.minReputation) {
    return {
      success: false,
      message: 'Reputasi minimal ' + bankOffer.minReputation + '⭐ diperlukan untuk ' + bankOffer.bankName + '.'
    };
  }

  var totalRepayable = Math.round(bankOffer.amount * (1 + bankOffer.interestRate));
  var dailyInstallment = Math.ceil(totalRepayable / bankOffer.tenorDays);

  gameState.activeLoan = {
    bankId: bankOffer.id,
    bankName: bankOffer.bankName,
    principal: bankOffer.amount,
    remainingBalance: totalRepayable,
    dailyInstallment: dailyInstallment,
    daysRemaining: bankOffer.tenorDays
  };

  agency.cash += bankOffer.amount;
  return {
    success: true,
    message: 'Dana pinjaman ' + bankOffer.bankName + ' cair ke kas agensi!'
  };
};

BankingSystem.processDailyInstallment = function (gameState) {
  var loan = gameState.activeLoan;
  if (!loan) return null;

  var payment = Math.min(loan.remainingBalance, loan.dailyInstallment);
  gameState.agency.cash -= payment;
  loan.remainingBalance -= payment;
  loan.daysRemaining = Math.max(0, loan.daysRemaining - 1);

  if (loan.remainingBalance <= 0) {
    var bankName = loan.bankName;
    gameState.activeLoan = null;
    return { paid: payment, completed: true, bankName: bankName };
  }

  return { paid: payment, completed: false, remaining: loan.remainingBalance };
};

BankingSystem.repayEarly = function (gameState) {
  var loan = gameState.activeLoan;
  if (!loan) {
    return { success: false, message: 'Tidak ada pinjaman aktif.' };
  }
  if (gameState.agency.cash < loan.remainingBalance) {
    return { success: false, message: 'Kas agensi belum mencukupi untuk pelunasan penuh.' };
  }

  gameState.agency.cash -= loan.remainingBalance;
  var bankName = loan.bankName;
  gameState.activeLoan = null;
  return {
    success: true,
    message: 'Pinjaman ' + bankName + ' berhasil dilunasi seluruhnya!'
  };
};

export { BankingSystem };
