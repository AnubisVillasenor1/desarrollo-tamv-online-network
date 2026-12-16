export type GovernanceAnswer = "yes" | "partial" | "no" | "unknown" | "not_applicable";
export type GovernanceDimension = "utility" | "trust";

export type GovernanceControlResponse = {
  weight: number;
  dimension: GovernanceDimension;
  answer: GovernanceAnswer | null;
};

export type GovernanceDimensionScore = {
  percentage: number | null;
  applicable: number;
};

export type GovernanceScore = {
  dimensions: Record<GovernanceDimension, GovernanceDimensionScore>;
  answered: number;
  applicable: number;
  attention: number;
};

export function scoreGovernanceControls(responses: GovernanceControlResponse[]): GovernanceScore {
  const answered = responses.filter(({ answer }) => answer !== null).length;
  const dimensions = {} as Record<GovernanceDimension, GovernanceDimensionScore>;

  for (const dimension of ["utility", "trust"] as const) {
    const applicableResponses = responses.filter(({ answer, dimension: responseDimension }) => responseDimension === dimension && answer !== "not_applicable");
    const denominator = applicableResponses.reduce((total, { weight }) => total + weight, 0);
    const earned = applicableResponses.reduce((total, { answer, weight }) => {
      if (answer === "yes") return total + weight;
      if (answer === "partial") return total + weight / 2;
      return total;
    }, 0);

    dimensions[dimension] = {
      percentage: denominator === 0 ? null : Math.round((earned / denominator) * 100),
      applicable: applicableResponses.length,
    };
  }

  const applicableResponses = responses.filter(({ answer }) => answer !== "not_applicable");

  return {
    dimensions,
    answered,
    applicable: applicableResponses.length,
    attention: applicableResponses.filter(({ answer }) => answer !== "yes").length,
  };
}
