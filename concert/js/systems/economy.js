export class EconomySystem {
  static formatRupiah(amount) {
    const val = Math.round(Number(amount) || 0);
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(val);
  }

  static calculateProjectCost(project, agency) {
    if (!project) return 0;
    const venueCost = project.venue?.rentalCost || 0;
    const stageCost = project.stageGear?.cost || 0;
    const soundCost = project.soundGear?.cost || 0;
    const lightCost = project.lightingGear?.cost || 0;

    const discount = agency?.artistDiscount || 0;
    const artistsCost = (project.lineup || []).reduce(
      (sum, artist) => sum + Math.round(artist.fee * (1 - discount)),
      0
    );

    return venueCost + stageCost + soundCost + lightCost + artistsCost;
  }

  static calculateTotalHype(project, agency) {
    if (!project) return 10;
    const artistHype = (project.lineup || []).reduce((sum, a) => sum + (a.popularity || 15), 0);
    const stageBonus = (project.stageGear?.hypeBonus || 0) * 100;
    const repBonus = ((agency?.reputation || 1.0) - 1.0) * 12;
    const eventBonus = project.bonusHype || 0;

    return Math.min(100, Math.max(5, Math.round(artistHype * 0.65 + stageBonus + repBonus + eventBonus)));
  }

  static calculateSponsorIncome(project, agency) {
    if (!project || !project.sponsors?.length) return 0;
    const bonusMultiplier = 1 + (agency?.sponsorBonus || 0);
    const raw = project.sponsors.reduce((sum, sp) => sum + (sp.payout || 0), 0);
    return Math.round(raw * bonusMultiplier);
  }
}
