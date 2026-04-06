import json
import random
import sys
from pathlib import Path


DEFAULT_WEIGHTS = {
    "skill": 0.45,
    "interest": 0.2,
    "department": 0.2,
    "experience": 0.1,
    "companyType": 0.05,
}

EXPERIENCE_DIFFICULTY_MAP = {
    "Beginner": ["Easy"],
    "Intermediate": ["Easy", "Medium"],
    "Advanced": ["Easy", "Medium", "Hard"],
}


def normalize_text(value=""):
    return str(value).strip().lower()


def normalize_array(value):
    if value is None:
        return []
    if isinstance(value, list):
        return [normalize_text(v) for v in value if normalize_text(v)]
    chunks = str(value).replace(";", ",").replace("|", ",").split(",")
    return [normalize_text(v) for v in chunks if normalize_text(v)]


def company_key(company):
    return str(company.get("_id") or f"{company.get('company_name', '')}-{company.get('role', '')}-{company.get('company_type', '')}")


def load_companies():
    base_dir = Path(__file__).resolve().parents[2]
    data_path = base_dir / "data" / "processed" / "companies.db.json"
    if not data_path.exists():
        return []
    with data_path.open("r", encoding="utf-8") as f:
        data = json.load(f)
        return data if isinstance(data, list) else []


def score_company(company, preferences, weights=DEFAULT_WEIGHTS):
    student_skills = normalize_array(preferences.get("skills", []))
    student_interests = normalize_array(preferences.get("interests", []))
    student_department = normalize_text(preferences.get("department", ""))
    preferred_company_type = normalize_text(preferences.get("preferredCompanyType", ""))
    experience_level = preferences.get("experienceLevel", "Beginner")

    company_skills = normalize_array(company.get("required_skills", []))
    company_interests = normalize_array(company.get("interests", []))
    company_departments = normalize_array(company.get("preferred_departments", []))
    company_type = normalize_text(company.get("company_type", ""))

    skill_overlap = [s for s in student_skills if s in company_skills]
    skill_score = len(skill_overlap) / len(company_skills) if company_skills else 0

    interest_overlap = [i for i in student_interests if i in company_interests]
    if company_interests:
        interest_score = len(interest_overlap) / len(company_interests)
    else:
        interest_score = 0 if student_interests else 1

    department_score = 1 if student_department in company_departments else 0.2

    allowed_difficulties = EXPERIENCE_DIFFICULTY_MAP.get(experience_level, ["Easy"])
    experience_score = 1 if company.get("difficulty") in allowed_difficulties else 0.35

    company_type_score = 1 if preferred_company_type in ["", "any", company_type] else 0

    weighted_score = (
        skill_score * weights["skill"]
        + interest_score * weights["interest"]
        + department_score * weights["department"]
        + experience_score * weights["experience"]
        + company_type_score * weights["companyType"]
    )

    return {
        "weightedScore": weighted_score,
        "skillScore": skill_score,
        "interestScore": interest_score,
        "departmentScore": department_score,
        "experienceScore": experience_score,
        "missingSkills": [s for s in company_skills if s not in student_skills],
        "matchedSkills": skill_overlap,
    }


def chromosome_fitness(chromosome, preferences):
    if not chromosome:
        return 0
    scores = [score_company(company, preferences)["weightedScore"] for company in chromosome]
    mean_score = sum(scores) / len(scores)
    unique_roles = len({normalize_text(c.get("role", "")) for c in chromosome})
    diversity_boost = min(unique_roles / max(len(chromosome), 1), 1) * 0.08
    return mean_score + diversity_boost


def unique_random_companies(companies, size):
    size = min(size, len(companies))
    if size <= 0:
        return []
    return random.sample(companies, size)


def tournament_select(population, k=3):
    sample = random.sample(population, min(k, len(population)))
    return max(sample, key=lambda x: x["fitness"])["chromosome"]


def crossover(parent_a, parent_b, chromosome_size, pool):
    if len(parent_a) < 2 or len(parent_b) < 2:
        return unique_random_companies(pool, chromosome_size)

    cut = random.randint(0, chromosome_size - 1)
    child = parent_a[:cut] + parent_b[cut:]

    deduped = []
    seen = set()
    for company in child:
        key = company_key(company)
        if key not in seen:
            seen.add(key)
            deduped.append(company)

    while len(deduped) < min(chromosome_size, len(pool)):
        candidate = random.choice(pool)
        key = company_key(candidate)
        if key not in seen:
            seen.add(key)
            deduped.append(candidate)

    return deduped


def mutate(chromosome, pool, mutation_rate=0.15):
    if not chromosome or random.random() > mutation_rate:
        return chromosome

    mutated = list(chromosome)
    idx = random.randint(0, len(mutated) - 1)
    current = {company_key(c) for c in mutated}
    candidates = [c for c in pool if company_key(c) not in current]
    if candidates:
        mutated[idx] = random.choice(candidates)
    return mutated


def build_reason_text(company, breakdown):
    reasons = []
    if breakdown["skillScore"] > 0:
        reasons.append(f"Strong skill overlap ({round(breakdown['skillScore'] * 100)}%)")
    if breakdown["interestScore"] > 0:
        reasons.append("Matches your interest area")
    if breakdown["departmentScore"] == 1:
        reasons.append("Department compatible")
    if breakdown["experienceScore"] >= 1:
        reasons.append("Difficulty suitable for your experience level")
    if not reasons:
        reasons.append(f"Potential fit for {company.get('role', 'role')}")
    return reasons


def skill_roadmap(recommendations):
    freq = {}
    for item in recommendations:
        for skill in item.get("missingSkills", []):
            freq[skill] = freq.get(skill, 0) + 1

    ranked = sorted(freq.items(), key=lambda x: x[1], reverse=True)[:8]
    return [
        {
            "skill": skill,
            "priority": count,
            "suggestion": f"Practice {skill} through projects and mock interviews",
        }
        for skill, count in ranked
    ]


def build_resume_tips(recommendations, preferences):
    roles = [r.get("role", "") for r in recommendations[:3]]
    interests = preferences.get("interests", [])
    return [
        f"Tailor your resume headline for {', '.join(roles) if roles else 'target roles'}.",
        f"Highlight {preferences.get('experienceLevel', 'Beginner')} level projects aligned with {', '.join(interests) if interests else 'your interests'}.",
        "Add quantified impact bullets (performance improvements, users reached, cost savings).",
        "Include GitHub/portfolio links and list tools with proficiency levels.",
    ]


def run_ga(preferences, options):
    companies = load_companies()
    if not companies:
        return {"error": "No companies available in local dataset. Please run dataset preparation first."}

    top_n = int(options.get("topN", 6))
    chromosome_size = int(options.get("chromosomeSize", 6))
    population_size = int(options.get("populationSize", 24))
    generations = int(options.get("generations", 35))
    mutation_rate = float(options.get("mutationRate", 0.15))

    pref_type = preferences.get("preferredCompanyType")
    if pref_type and pref_type != "Any":
        filtered = [c for c in companies if c.get("company_type") == pref_type]
        if len(filtered) >= chromosome_size:
            companies = filtered

    selected_department = normalize_text(preferences.get("department", ""))
    if selected_department:
        dept_filtered = []
        for company in companies:
            company_departments = normalize_array(company.get("preferred_departments", []))
            if selected_department in company_departments:
                dept_filtered.append(company)

        if len(dept_filtered) >= max(chromosome_size, top_n):
            companies = dept_filtered

    chromosome_size = min(chromosome_size, len(companies))
    population = [
        {"chromosome": unique_random_companies(companies, chromosome_size), "fitness": 0}
        for _ in range(population_size)
    ]

    for _ in range(generations):
        for individual in population:
            individual["fitness"] = chromosome_fitness(individual["chromosome"], preferences)

        population.sort(key=lambda x: x["fitness"], reverse=True)
        elite_count = max(2, int(population_size * 0.15))
        next_population = population[:elite_count]

        while len(next_population) < population_size:
            parent_a = tournament_select(population)
            parent_b = tournament_select(population)
            child = crossover(parent_a, parent_b, chromosome_size, companies)
            child = mutate(child, companies, mutation_rate)
            next_population.append({"chromosome": child, "fitness": chromosome_fitness(child, preferences)})

        population = next_population

    population.sort(key=lambda x: x["fitness"], reverse=True)
    best = population[0]["chromosome"]

    recommendations = []
    for company in best:
        breakdown = score_company(company, preferences)
        recommendations.append(
            {
                "companyId": company_key(company),
                "company_name": company.get("company_name", "Unknown"),
                "role": company.get("role", "Unknown"),
                "package": company.get("package", 0),
                "difficulty": company.get("difficulty", "Medium"),
                "company_type": company.get("company_type", "MNC"),
                "required_skills": company.get("required_skills", []),
                "matchPercentage": round(breakdown["weightedScore"] * 100),
                "matchedSkills": breakdown["matchedSkills"],
                "missingSkills": breakdown["missingSkills"],
                "reasons": build_reason_text(company, breakdown),
            }
        )

    recommendations.sort(key=lambda x: x["matchPercentage"], reverse=True)
    recommendations = recommendations[:top_n]

    return {
        "recommendations": recommendations,
        "roadmap": skill_roadmap(recommendations),
        "resumeTips": build_resume_tips(recommendations, preferences),
        "gaStats": {
            "populationSize": population_size,
            "generations": generations,
            "mutationRate": mutation_rate,
            "chromosomeSize": chromosome_size,
            "objective": "Maximize weighted fit between student profile and company constraints",
            "engine": "python",
        },
    }


def main():
    try:
        payload = json.loads(sys.stdin.read() or "{}")
        preferences = payload.get("preferences", {})
        options = payload.get("options", {})
        result = run_ga(preferences, options)
        print(json.dumps(result))
    except Exception as exc:
        print(json.dumps({"error": str(exc)}))
        sys.exit(1)


if __name__ == "__main__":
    main()
