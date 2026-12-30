import type { ComponentType } from "react";
import type { FlowId, Results } from "../data";
import { CampaignFlow, InboundFlow, SignalsFlow, TrialsFlow } from "./engage";
import { ForecastFlow, ForecastWidget, MeasureFlow, RenewFlow } from "./grow";
import { ClaimWidget, ContactFlow, FindFlow, MessageFlow, SizeFlow } from "./launch";
import { BuildWidget, MarketFlow, MarketWidget, PriceFlow, PriceWidget, ShapeFlow } from "./plan";
import { BeginFlow, DealsFlow, DiscountWidget, SalesFlow } from "./sell";
import { EnrichFlow, EnrichWidget, ScoreFlow, ScoreWidget, TerritoryFlow } from "./target";

export const VIEWS: { [K in FlowId]: ComponentType<{ result: Results[K] }> } = {
  market: MarketFlow, shape: ShapeFlow, price: PriceFlow, enrich: EnrichFlow, score: ScoreFlow, territory: TerritoryFlow, size: SizeFlow, find: FindFlow, message: MessageFlow, contact: ContactFlow,
  inbound: InboundFlow, signals: SignalsFlow, campaign: CampaignFlow, trials: TrialsFlow, sales: SalesFlow, deals: DealsFlow, begin: BeginFlow, forecast: ForecastFlow, renew: RenewFlow, measure: MeasureFlow,
};
export const WIDGETS: Record<string, ComponentType> = { market: MarketWidget, build: BuildWidget, price: PriceWidget, enrich: EnrichWidget, score: ScoreWidget, claim: ClaimWidget, discount: DiscountWidget, forecast: ForecastWidget };
