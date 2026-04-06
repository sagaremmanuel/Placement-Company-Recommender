import { runRecommendationWithPython } from '../services/pythonGAService.js';
import { getProfileByEmail, upsertProfile } from '../utils/dataStore.js';

export const getRecommendations = async (req, res, next) => {
  try {
    const payload = req.body;

    if (!payload.department || !payload.skills || !payload.interests) {
      return res.status(400).json({
        message: 'department, skills and interests are required',
      });
    }

    const result = await runRecommendationWithPython(payload, {
      topN: payload.topN || 6,
      chromosomeSize: payload.topN || 6,
    });

    return res.json(result);
  } catch (error) {
    return next(error);
  }
};

export const saveUserProfile = async (req, res, next) => {
  try {
    const { name, email, ...rest } = req.body;

    if (!name || !email) {
      return res.status(400).json({ message: 'name and email are required' });
    }

    const profile = await upsertProfile({ name, email, ...rest });

    return res.status(201).json(profile);
  } catch (error) {
    return next(error);
  }
};

export const getUserProfile = async (req, res, next) => {
  try {
    const profile = await getProfileByEmail(req.params.email);
    if (!profile) {
      return res.status(404).json({ message: 'Profile not found' });
    }

    return res.json(profile);
  } catch (error) {
    return next(error);
  }
};
