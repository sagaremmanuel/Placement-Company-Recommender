import mongoose from 'mongoose';

const userProfileSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    department: { type: String, required: true },
    skills: { type: [String], default: [] },
    interests: { type: [String], default: [] },
    experienceLevel: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      default: 'Beginner',
    },
    preferredCompanyType: {
      type: String,
      enum: ['Startup', 'MNC', 'Product-based', 'Service-based', 'Any'],
      default: 'Any',
    },
  },
  { timestamps: true }
);

export default mongoose.model('UserProfile', userProfileSchema);
