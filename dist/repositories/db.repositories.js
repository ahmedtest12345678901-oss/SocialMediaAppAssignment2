"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DBRepository = void 0;
class DBRepository {
    model;
    constructor(model) {
        this.model = model;
    }
    async create(data) {
        return this.model.create(data);
    }
    async find(filter = {}, select, options) {
        return this.model.find(filter, select, options);
    }
    async findOne(filter, select) {
        return this.model.findOne(filter, select);
    }
    async updateOne(filter, update) {
        return this.model.updateOne(filter, update);
    }
    async findOneAndUpdate(filter, update, options = { new: true }) {
        return this.model.findOneAndUpdate(filter, update, options);
    }
    async deleteOne(filter) {
        return await this.model.deleteOne(filter);
    }
}
exports.DBRepository = DBRepository;
