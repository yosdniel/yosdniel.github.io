import { PORTAL_TIERS } from './onlinePortalSystem.js';

function TicketingSystem() {}

TicketingSystem.getPlatformFeeRate = function (portalLevel) {
  var level = typeof portalLevel === 'number' ? portalLevel : 0;
  var tier = PORTAL_TIERS.find(function (t) {
    return t.level === level;
  }) || PORTAL_TIERS[0];
  return tier.commissionRate;
};

// Simulasi penjualan tiket harian menjelang Hari-H
TicketingSystem.simulateDailySales = function (project, agency, demandMultiplier) {
  var mult = typeof demandMultiplier === 'number' ? demandMultiplier : 1.0;

  if (!project || !project.venue || project.daysLeft <= 0) {
    return { newlySold: 0, netRevenue: 0, feeCut: 0 };
  }

  var capacity = project.venue.capacity;
  var remainingSeats = Math.max(0, capacity - (project.ticketsSold || 0));
  if (remainingSeats === 0) {
    return { newlySold: 0, netRevenue: 0, feeCut: 0 };
  }

  var prices = project.ticketPrices || {};
  var festPrice = prices.festival || 150000;
  var vipPrice = prices.vip || 350000;
  var avgPrice = (festPrice + vipPrice) / 2;

  var rep = agency && agency.reputation ? agency.reputation : 1;
  var lineupCount = Array.isArray(project.lineup) && project.lineup.length > 0 ? project.lineup.length : 1;
  var idealPrice = 120000 + rep * 85000 + lineupCount * 45000;
  var priceSensitivity = Math.max(0.25, Math.min(1.6, idealPrice / Math.max(50000, avgPrice)));

  var hypeFactor = (project.hype || 25) / 100;
  var baseDailyRate = capacity * (0.04 + hypeFactor * 0.09) * priceSensitivity * mult;
  var newlySold = Math.min(remainingSeats, Math.max(1, Math.round(baseDailyRate)));

  var gross = newlySold * avgPrice;
  var portalLvl = agency && typeof agency.portalLevel === 'number' ? agency.portalLevel : 0;
  var feeRate = TicketingSystem.getPlatformFeeRate(portalLvl);
  var feeCut = Math.round(gross * feeRate);
  var netRevenue = gross - feeCut;

  project.ticketsSold = (project.ticketsSold || 0) + newlySold;
  project.ticketRevenueNet = (project.ticketRevenueNet || 0) + netRevenue;

  return {
    newlySold: newlySold,
    netRevenue: netRevenue,
    feeCut: feeCut
  };
};

export { TicketingSystem };
