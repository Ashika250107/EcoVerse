export interface GhostRegionSummary {
  region: string;
  naive_change: number;
  corrected_change: number;
  lo90: number;
  hi90: number;
  p_decline: number;
  expected_genuine_site_species_losses: number;
}

export interface GhostTrajectory {
  corrected: number[];
  lo: number[];
  hi: number[];
  naive: number[];
}

export interface GhostRegionSpecies {
  region: string;
  species_id: string;
  conservation_weight: number;
  n_sites: number;
  naive_W0: number;
  naive_W3: number;
  naive_change: number;
  corrected_W0: number;
  corrected_W3: number;
  corrected_change: number;
  change_lo90: number;
  change_hi90: number;
  p_decline: number;
  p_increase: number;
  verdict: string;
  truth_change_cal_sites?: number;
  model_change_cal_sites?: number;
  naive_change_cal_sites?: number;
  trajectory: GhostTrajectory;
}

export interface GhostSpeciesMeta {
  species_id: string;
  guild: string;
  audio_suitability: number;
  camera_suitability: number;
  conservation_weight: number;
}

export interface GhostValidationMetric {
  auc: number;
  brier: number;
  logloss: number;
  n: number;
}

export interface GhostValidation {
  tempering_alpha?: number;
  hmm_model: GhostValidationMetric;
  no_temporal_model?: GhostValidationMetric;
  habitat_prior_only?: GhostValidationMetric;
  naive_any_detection: GhostValidationMetric;
  naive_detection_rate: GhostValidationMetric;
  trend_recovery_cal_region_x_species: {
    rmse_naive: number;
    rmse_model: number;
    corr_naive: number;
    corr_model: number;
    sign_agree_naive: number;
    sign_agree_model: number;
  };
  verdict_accuracy_cal_region_x_species?: {
    n: number;
    three_class_accuracy_naive: number;
    three_class_accuracy_model: number;
    naive_declines_that_were_not_real: number;
    of_those_model_correctly_says_not_a_loss: number;
    naive_increases_that_were_not_real: number;
    of_those_model_correctly_says_not_a_gain: number;
  };
}

export interface GhostAuditSelected {
  site_id: string;
  value?: number;
  exp_loss?: number;
  region: string;
  audit_cost: number;
  elevation_m?: number;
  why: string;
}

export interface GhostAuditSummary {
  budget: number;
  cost_used: number;
  n_sites: number;
  per_region: Record<string, number>;
  value_selected?: number;
  value_random_feasible_mean?: number;
  value_cheapest_first?: number;
  constraint_ok: boolean;
}

export interface GhostResultsData {
  generated_by?: string;
  seed?: number;
  bootstrap_models?: number;
  draws_per_model?: number;
  cleaning_report: Record<string, number | Record<string, number>>;
  validation: GhostValidation;
  detection_bias?: Record<string, unknown>;
  region_summary: GhostRegionSummary[];
  region_species: GhostRegionSpecies[];
  species: GhostSpeciesMeta[];
  top_genuine_losses_blind?: Record<string, unknown>[];
  top_ghosts_blind?: Record<string, unknown>[];
  audit: {
    summary: GhostAuditSummary;
    selected: GhostAuditSelected[];
  };
  priority_regions?: Record<string, unknown>[];
}
