function EconomySystem() {}

EconomySystem.formatRupiah = function (amount) {
  var val = Math.round(Number(amount) || 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(val);
};

EconomySystem.calculateProjectCost = function (project, agency) {
  if (!project) return 0;
  var venueCost = project.venue && project.venue.rentalCost ? project.venue.rentalCost : 0;
  var stageCost = project.stageGear && project.stageGear.cost ? project.stageGear.cost : 0;
  var soundCost = project.soundGear && project.soundGear.cost ? project.soundGear.cost : 0;
  var lightCost = project.lightingGear && project.lightingGear.cost ? project.lightingGear.cost : 0;

  var discount = agency && agency.artistDiscount ? agency.artistDiscount : 0;
  var lineup = Array.isArray(project.lineup) ? project.lineup : [];
  var artistsCost = lineup.reduce(function (sum, artist) {
    return sum + Math.round((artist.fee || 0) * (1 - discount));
  }, 0);

  return venueCost + stageCost + soundCost + lightCost + artistsCost;
};

EconomySystem.calculateTotalHype = function (project, agency) {
  if (!project) return 10;
  var lineup = Array.isArray(project.lineup) ? project.lineup : [];
  var artistHype = lineup.reduce(function (sum, a) {
    return sum + (a.popularity || 15);
  }, 0);

  var stageBonus = (project.stageGear && project.stageGear.hypeBonus ? project.stageGear.hypeBonus : 0) * 100;
  var rep = agency && agency.reputation ? agency.reputation : 1.0;
  var repBonus = (rep - 1.0) * 12;
  var eventBonus = project.bonusHype || 0;

  return Math.min(100, Math.max(5, Math.round(artistHype * 0.65 + stageBonus + repBonus + eventBonus)));
};

EconomySystem.calculateSponsorIncome = function (project, agency) {
  if (!project || !Array.isArray(project.sponsors) || project.sponsors.length === 0) return 0;
  var bonusMultiplier = 1 + (agency && agency.sponsorBonus ? agency.sponsorBonus : 0);
  var raw = project.sponsors.reduce(function (sum, sp) {
    return sum + (sp.payout || 0);
  }, 0);
  return Math.round(raw * bonusMultiplier);
};

export { EconomySystem };
