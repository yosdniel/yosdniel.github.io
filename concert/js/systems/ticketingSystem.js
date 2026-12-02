import { PORTAL_TIERS } from './onlinePortalSystem.js';

export class TicketingSystem {
  static getPlatformFeeRate(portalLevel = 0) {
    const tier = PORTAL_TIERS.find((t) => t.level === portalLevel) || PORTAL_TIERS[0];
    return tier.commissionRate;
  }

  // Simulasi penjualan tiket harian menjelang Hari-H
  static simulateDailySales(project, agency, demandMultiplier = 1.0) {
    if (!project || !project.venue || project.daysLeft <= 0) {
      return { newlySold: 0, netRevenue: 0, feeCut: 0 };
    }

    const capacity = project.venue.capacity;
    const remainingSeats = Math.max(0, capacity - (project.ticketsSold || 0));
    if (remainingSeats === 0) return { newlySold: 0, netRevenue: 0, feeCut: 0 };

    const avgPrice = ((project.ticketPrices?.festival || 150000) + (project.ticketPrices?.vip || 350000)) / 2;
    const idealPrice = 120000 + (agency?.reputation || 1) * 85000 + (project.lineup?.length || 1) * 45000;
    const priceSensitivity = Math.max(0.25, Math.min(1.6, idealPrice / Math.max(50000, avgPrice)));

    const hypeFactor = (project.hype || 25) / 100;
    const baseDailyRate = capacity * (0.04 + hypeFactor * 0.09) * priceSensitivity * demandMultiplier;
    const newlySold = Math.min(remainingSeats, Math.max(1, Math.round(baseDailyRate)));

    const gross = newlySold * avgPrice;
    const feeRate = this.getPlatformFeeRate(agency?.portalLevel || 0);
    const feeCut = Math.round(gross * feeRate);
    const netRevenue = gross - feeCut;

    project.ticketsSold = (project.ticketsSold || 0) + newlySold;
    project.ticketRevenueNet = (project.ticketRevenueNet || 0) + netRevenue;

    return { newlySold, netRevenue, feeCut };
  }
}
