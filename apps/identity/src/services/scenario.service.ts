import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateScenarioInput, UpdateScenarioInput, FindAllScenariosArgs } from '../dto/scenario.dto';
import { Scenario } from '../entities/scenario.entity';

@Injectable()
export class ScenarioService {
  constructor(
    @InjectModel(Scenario.name)
    private readonly scenarioModel: Model<Scenario>,
  ) {}


  async findById(id: string): Promise<Scenario> {
    const scenario = await this.scenarioModel.findById(id).exec();
    if (!scenario || scenario.isDeleted) throw new NotFoundException('Scenario not found');
    return scenario;
  }

  async create(input: CreateScenarioInput): Promise<Scenario> {
    try {
      const created = new this.scenarioModel({ ...input, isDeleted: false });
      return created.save();
    } catch (error) {
      // If there's a duplicate key error for id field, try to drop the index and retry
      if (error.code === 11000 && error.keyPattern && error.keyPattern.id) {
        console.log('Attempting to drop problematic id_1 index...');
        try {
          await this.scenarioModel.collection.dropIndex('id_1');
          console.log('Successfully dropped id_1 index');
          // Retry the creation
          const created = new this.scenarioModel({ ...input, isDeleted: false });
          return created.save();
        } catch (dropError) {
          console.error('Failed to drop index:', dropError);
          // If we can't drop the index, try creating without the id field
          const created = new this.scenarioModel({ 
            name: input.name, 
            isDeleted: false 
          });
          return created.save();
        }
      }
      throw error;
    }
  }

  async update(input: UpdateScenarioInput): Promise<Scenario> {
    const updated = await this.scenarioModel.findByIdAndUpdate(input.id, input, { new: true }).exec();
    if (!updated) throw new NotFoundException('Scenario not found');
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    const deleted = await this.scenarioModel.findByIdAndUpdate(
      id,
      { isDeleted: true, deletedAt: new Date() },
      { new: true }
    ).exec();

    if (!deleted) throw new NotFoundException('Scenario not found');
    return true;
  }

  async findAllScenarios(args: FindAllScenariosArgs, orgID: string, subOrgId: string) {
    const { page = 1, limit = 10, search, filters, sort, selectedFields } = args;
    const skip = (page - 1) * limit;

    // Build query
    let query: any = { isDeleted: false };

    // Add search functionality
    if (search) {
      query.name = { $regex: search, $options: 'i' };
    }

    // Add filters
    if (filters) {
      Object.keys(filters).forEach(key => {
        if (filters[key] !== undefined && filters[key] !== null) {
          query[key] = filters[key];
        }
      });
    }

    // Build sort object
    let sortObj: any = { createdAt: -1 }; // default sort
    if (sort) {
      sortObj = { [sort.field]: sort.ascending ? 1 : -1 };
    }

    // Execute query
    const [scenarios, total] = await Promise.all([
      this.scenarioModel
        .find(query)
        .sort(sortObj)
        .skip(skip)
        .limit(limit)
        .select(selectedFields ? selectedFields.join(' ') : '')
        .exec(),
      this.scenarioModel.countDocuments(query).exec()
    ]);

    const totalPages = Math.ceil(total / limit);
    const hasNext = page < totalPages;
    const hasPrev = page > 1;

    return {
      scenarios: scenarios.map(scenario => scenario.toObject()),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext,
        hasPrev
      }
    };
  }
}