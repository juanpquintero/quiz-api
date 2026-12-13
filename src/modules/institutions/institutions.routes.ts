import { Router } from 'express';
import { authenticate } from '../../shared/middlewares/authenticate.middleware';
import { asyncHandler } from '../../shared/utils/async-handler';
import { InstitutionController } from './institutions.controller';
import { InstitutionRepository } from './institutions.repository';
import { InstitutionService } from './institutions.service';

/**
 * Rutas del módulo Institutions:
 * - GET /api/v1/institutions/me (authenticate -> getMe)
 */
export function createInstitutionsRouter(): Router {
  const router = Router();
  const institutionRepository = new InstitutionRepository();
  const institutionService = new InstitutionService(institutionRepository);
  const institutionController = new InstitutionController(institutionService);

  router.get('/me', authenticate, asyncHandler(institutionController.getMe));

  return router;
}
