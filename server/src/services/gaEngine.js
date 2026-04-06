import { normalizeArray, normalizeText } from '../utils/normalizers.js';
import { getCompanies } from '../utils/dataStore.js';

const DEFAULT_WEIGHTS = {
  skill: 0.45,
  interest: 0.2,
  department: 0.2,
  experience: 0.1,
  companyType: 0.05,
};

const EXPERIENCE_DIFFICULTY_MAP = {
  Beginner: ['Easy'],
  Intermediate: ['Easy', 'Medium'],
  Advanced: ['Easy', 'Medium', 'Hard'],
};

const randomInt = (max) => Math.floor(Math.random() * max);

const companyKey = (company) =>
  String(company._id || `${company.company_name}-${company.role}-${company.company_type}`);

const uniqueRandomCompanies = (companies, chromosomeSize) => {
  const available = [...companies];
  const selected = [];

  while (selected.length < chromosomeSize && available.length > 0) {
    const pickIndex = randomInt(available.length);
    selected.push(available[pickIndex]);
    available.splice(pickIndex, 1);
  }

  return selected;
};

// Fitness breakdown for a single company recommendation.
// Weighted score combines skill match, interests, department fit,
// experience compatibility, and preferred company type.
const scoreCompany = (company, preferences, weights = DEFAULT_WEIGHTS) => {
  const studentSkills = normalizeArray(preferences.skills);
  const studentInterests = normalizeArray(preferences.interests);
  const studentDepartment = normalizeText(preferences.department);
  const preferredCompanyType = normalizeText(preferences.preferredCompanyType);
  const experienceLevel = preferences.experienceLevel || 'Beginner';

  const companySkills = normalizeArray(company.required_skills);
  const companyInterests = normalizeArray(company.interests);
  const companyDepartments = normalizeArray(company.preferred_departments);
  const companyType = normalizeText(company.company_type);

  const skillOverlap = studentSkills.filter((skill) => companySkills.includes(skill));
  const skillScore = companySkills.length > 0 ? skillOverlap.length / companySkills.length : 0;

  const interestOverlap = studentInterests.filter((interest) => companyInterests.includes(interest));
  const interestScore =
    companyInterests.length > 0
      ? interestOverlap.length / companyInterests.length
      : studentInterests.length > 0
        ? 0
        : 1;

  const departmentScore =
    companyDepartments.length === 0 || companyDepartments.includes(studentDepartment) ? 1 : 0;

  const allowedDifficulties = EXPERIENCE_DIFFICULTY_MAP[experienceLevel] || ['Easy'];
  const experienceScore = allowedDifficulties.includes(company.difficulty) ? 1 : 0.35;

  const companyTypeScore =
    preferredCompanyType === 'any' || preferredCompanyType === '' || preferredCompanyType === companyType ? 1 : 0;

  const weightedScore =
    skillScore * weights.skill +
    interestScore * weights.interest +
    departmentScore * weights.department +
    experienceScore * weights.experience +
    companyTypeScore * weights.companyType;

  return {
    weightedScore,
    skillScore,
    interestScore,
    departmentScore,
    experienceScore,
    companyTypeScore,
    missingSkills: companySkills.filter((skill) => !studentSkills.includes(skill)),
    matchedSkills: skillOverlap,
  };
};

const chromosomeFitness = (chromosome, preferences) => {
  if (!chromosome.length) return 0;

  const companyScores = chromosome.map((company) => scoreCompany(company, preferences));
  const meanScore =
    companyScores.reduce((sum, scoreObj) => sum + scoreObj.weightedScore, 0) / companyScores.length;

  const uniqueRoles = new Set(chromosome.map((company) => normalizeText(company.role))).size;
  const diversityBoost = Math.min(uniqueRoles / Math.max(chromosome.length, 1), 1) * 0.08;

  return meanScore + diversityBoost;
};

// Selection strategy: tournament selection picks the best individual
// among random contenders, balancing exploitation and exploration.
const tournamentSelect = (population, tournamentSize = 3) => {
  let best = null;

  for (let index = 0; index < tournamentSize; index += 1) {
    const participant = population[randomInt(population.length)];
    if (!best || participant.fitness > best.fitness) best = participant;
  }

  return best.chromosome;
};

// Crossover: combine two parent recommendation sets using a single cut point,
// then remove duplicates and refill from pool to preserve chromosome size.
const crossover = (parentA, parentB, chromosomeSize, pool) => {
  if (parentA.length < 2 || parentB.length < 2) {
    return uniqueRandomCompanies(pool, chromosomeSize);
  }

  const cut = randomInt(chromosomeSize);
  const child = [...parentA.slice(0, cut), ...parentB.slice(cut)];

  const deduped = [];
  const seenIds = new Set();

  for (const company of child) {
    const companyId = companyKey(company);
    if (!seenIds.has(companyId)) {
      seenIds.add(companyId);
      deduped.push(company);
    }
  }

  while (deduped.length < chromosomeSize && deduped.length < pool.length) {
    const candidate = pool[randomInt(pool.length)];
    const candidateId = companyKey(candidate);
    if (!seenIds.has(candidateId)) {
      seenIds.add(candidateId);
      deduped.push(candidate);
    }
  }

  return deduped;
};

// Mutation: randomly replace one recommendation with another company
// from the candidate pool to prevent premature convergence.
const mutate = (chromosome, pool, mutationRate = 0.15) => {
  if (Math.random() > mutationRate || !chromosome.length) return chromosome;

  const mutated = [...chromosome];
  const replaceIndex = randomInt(mutated.length);
  const currentIds = new Set(mutated.map((company) => companyKey(company)));
  const candidates = pool.filter((company) => !currentIds.has(companyKey(company)));

  if (candidates.length > 0) {
    mutated[replaceIndex] = candidates[randomInt(candidates.length)];
  }

  return mutated;
};

const buildReasonText = (company, scoreBreakdown) => {
  const reasons = [];

  if (scoreBreakdown.skillScore > 0) {
    reasons.push(`Strong skill overlap (${Math.round(scoreBreakdown.skillScore * 100)}%)`);
  }
  if (scoreBreakdown.interestScore > 0) {
    reasons.push('Matches your interest area');
  }
  if (scoreBreakdown.departmentScore === 1) {
    reasons.push('Department compatible');
  }
  if (scoreBreakdown.experienceScore >= 1) {
    reasons.push('Difficulty suitable for your experience level');
  }
  if (reasons.length === 0) {
    reasons.push(`Potential fit for ${company.role}`);
  }

  return reasons;
};

const skillRoadmap = (recommendations) => {
  const frequency = new Map();

  recommendations.forEach((item) => {
    item.missingSkills.forEach((skill) => {
      frequency.set(skill, (frequency.get(skill) || 0) + 1);
    });
  });

  return [...frequency.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([skill, count]) => ({
      skill,
      priority: count,
      suggestion: `Practice ${skill} through projects and mock interviews`,
    }));
};

const buildResumeTips = (recommendations, preferences) => {
  const dominantRoles = recommendations.map((item) => item.role).slice(0, 3);

  return [
    `Tailor your resume headline for ${dominantRoles.join(', ') || 'target roles'}.`,
    `Highlight ${preferences.experienceLevel} level projects aligned with ${preferences.interests.join(', ') || 'your interests'}.`,
    'Add quantified impact bullets (performance improvements, users reached, cost savings).',
    'Include GitHub/portfolio links and list tools with proficiency levels.',
  ];
};

export const runRecommendationGA = async (preferences, options = {}) => {
  const topN = Number(options.topN || 6);
  const chromosomeSize = Number(options.chromosomeSize || 6);
  const populationSize = Number(options.populationSize || 24);
  const generations = Number(options.generations || 35);
  const mutationRate = Number(options.mutationRate || 0.15);

  let companies = await getCompanies();
  if (preferences.preferredCompanyType && preferences.preferredCompanyType !== 'Any') {
    const filtered = companies.filter(
      (company) => company.company_type === preferences.preferredCompanyType
    );
    if (filtered.length >= chromosomeSize) companies = filtered;
  }

  if (!companies.length) {
    throw new Error('No companies available in local dataset. Please run dataset preparation first.');
  }

  let population = Array.from({ length: populationSize }, () => ({
    chromosome: uniqueRandomCompanies(companies, Math.min(chromosomeSize, companies.length)),
    fitness: 0,
  }));

  // Evolution loop: evaluate, keep elites, generate offspring through
  // selection + crossover + mutation, and repeat for fixed generations.
  for (let generation = 0; generation < generations; generation += 1) {
    population = population.map((individual) => ({
      ...individual,
      fitness: chromosomeFitness(individual.chromosome, preferences),
    }));

    population.sort((a, b) => b.fitness - a.fitness);
    const elites = population.slice(0, Math.max(2, Math.floor(populationSize * 0.15)));
    const nextPopulation = [...elites];

    while (nextPopulation.length < populationSize) {
      const parentA = tournamentSelect(population);
      const parentB = tournamentSelect(population);
      const child = crossover(parentA, parentB, chromosomeSize, companies);
      const mutatedChild = mutate(child, companies, mutationRate);

      nextPopulation.push({
        chromosome: mutatedChild,
        fitness: chromosomeFitness(mutatedChild, preferences),
      });
    }

    population = nextPopulation;
  }

  population.sort((a, b) => b.fitness - a.fitness);
  const bestChromosome = population[0].chromosome;

  const detailedRecommendations = bestChromosome
    .map((company) => {
      const breakdown = scoreCompany(company, preferences);
      return {
        companyId: companyKey(company),
        company_name: company.company_name,
        role: company.role,
        package: company.package,
        difficulty: company.difficulty,
        company_type: company.company_type,
        required_skills: company.required_skills,
        matchPercentage: Math.round(breakdown.weightedScore * 100),
        matchedSkills: breakdown.matchedSkills,
        missingSkills: breakdown.missingSkills,
        reasons: buildReasonText(company, breakdown),
      };
    })
    .sort((a, b) => b.matchPercentage - a.matchPercentage)
    .slice(0, topN);

  return {
    recommendations: detailedRecommendations,
    roadmap: skillRoadmap(detailedRecommendations),
    resumeTips: buildResumeTips(detailedRecommendations, preferences),
    gaStats: {
      populationSize,
      generations,
      mutationRate,
      chromosomeSize,
      objective: 'Maximize weighted fit between student profile and company constraints',
    },
  };
};
