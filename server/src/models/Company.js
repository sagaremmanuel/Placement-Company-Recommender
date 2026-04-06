import mongoose from 'mongoose';

const companySchema = new mongoose.Schema(
  {
    company_name: { type: String, required: true, index: true },
    required_skills: { type: [String], default: [] },
    preferred_departments: { type: [String], default: [] },
    role: { type: String, required: true },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
    package: { type: Number, required: true },
    company_type: {
      type: String,
      enum: ['Startup', 'MNC', 'Product-based', 'Service-based'],
      default: 'MNC',
    },
    interests: { type: [String], default: [] },
    source: { type: String, default: 'custom' },
  },
  { timestamps: true }
);

export default mongoose.model('Company', companySchema);
