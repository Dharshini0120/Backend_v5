import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@ObjectType()
@Schema({
  timestamps: true,
  collection: 'scenarios',
})
export class Scenario extends Document {
  @Field(() => ID)
     declare _id: Types.ObjectId;

  @Field()
  @Prop({ required: true })
  name: string;

  @Field({ defaultValue: false })
  @Prop({ default: false })
  isDeleted: boolean;

  @Field({ nullable: true })
  @Prop({ type: Date, default: null })
  deletedAt?: Date;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}

export const ScenarioSchema = SchemaFactory.createForClass(Scenario);