import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { Clock } from './clock';
import { OperationsModule } from './operations.module';

describe('operations api', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [OperationsModule] })
      .overrideProvider(Clock)
      .useValue({ now: () => new Date('2026-01-01') })
      .compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('requires a user', async () => {
    await request(app.getHttpServer()).get('/operations/op-1').expect(401);
  });

  it('creates then finds an operation', async () => {
    const { body } = await request(app.getHttpServer())
      .post('/operations')
      .set('x-user-id', 'ada')
      .send({ title: '  Vente ', organizationId: 'org-ada' })
      .expect(201);

    expect(body).toMatchObject({ title: 'Vente', createdAt: '2026-01-01T00:00:00.000Z' });

    const response = await request(app.getHttpServer()).get(`/operations/${body.id}`).set('x-user-id', 'ada');
    expect(response.status).toBe(200);
    expect(response.body).toEqual(body);
  });

  it.each([
    ['without title', { organizationId: 'org-ada' }, 400],
    ['with a blank title', { title: ' ', organizationId: 'org-ada' }, 400],
    ['in another organization', { title: 'Vente', organizationId: 'org-grace' }, 403],
  ])('refuses an operation %s', async (_, body, status) => {
    const response = await request(app.getHttpServer()).post('/operations').set('x-user-id', 'ada').send(body);

    expect(response.status).toBe(status);
  });

  it('answers 404 when the operation does not exist', () => {
    return request(app.getHttpServer()).get('/operations/nope').set('x-user-id', 'ada').expect(404);
  });
});
