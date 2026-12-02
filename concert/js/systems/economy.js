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
    const venueCost = (project.venue && project.venue.rentalCost) ? project.venue.rentalCost : 0;
    const stageCost = (project.stageGear && project.stageGear.cost) ? project.stageGear.cost : 0;
    const soundCost = (project.soundGear && project.soundGear.cost) ? project.soundGear.cost : 0;
    const lightCost = (project.lightingGear && project.lightingGear.cost) ? project.lightingGear.cost : 0;

    const discount = (agency && agency.artistDiscount) ? agency.artistDiscount : 0;
    const lineup = Array.isArray(project.lineup) ? project.lineup : [];
    const artistsCost = lineup.reduce(function (sum, artist) {
      return sum + Math.round((artist.fee || 0) * (1 - discount));
    }, 0);

    return venueCost + stageCost + soundCost + lightCost + artistsCost;
  }

  static calculateTotalHype(project, agency) {
    if (!project) return 10;
    const lineup = Array.isArray(project.lineup) ? project.lineup : [];
    const artistHype = lineup.reduce(function (sum, a) {
      return sum + (a.popularity || 15);
    }, 0);

    const stageBonus = ((project.stageGear && project.stageGear.hypeBonus) ? project.stageGear.hypeBonus : 0) * 100;
    const rep = (agency && agency.reputation) ? agency.reputation : 1.0;
    const repBonus = (rep - 1.0) * 12;
    const eventBonus = project.bonusHype || 0;

    return Math.min(100, Math.max(5, Math.round(artistHype * 0.65 + stageBonus + repBonus + eventBonus)));
  }

  static calculateSponsorIncome(project, agency) {
    if (!project || !Array.isArray(project.sponsors) || project.sponsors.length === 0) return 0;
    const bonusMultiplier = 1 + ((agency && agency.sponsorBonus) ? agency.sponsorBonus : 0);
    const raw = project.sponsors.reduce(function (sum, sp) {
      return sum + (sp.payout || 0);
    }, 0);
    return Math.round(raw * bonusMultiplier);
  }
}
