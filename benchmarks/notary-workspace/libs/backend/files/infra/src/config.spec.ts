describe('files config', () => {
  const env = process.env;

  beforeEach(() => {
    process.env = { ...env };
  });

  afterAll(() => {
    process.env = env;
  });

  it('has defaults', () => {
    jest.isolateModules(() => {
      const { config } = require('./config');
      expect(config).toEqual({ bucket: 'files-dev', maxSize: 1000 });
    });
  });

  it('reads the environment', () => {
    process.env['FILES_BUCKET'] = 'files-prod';
    process.env['FILES_MAX_SIZE'] = '5';

    jest.isolateModules(() => {
      const { config } = require('./config');
      expect(config).toEqual({ bucket: 'files-prod', maxSize: 5 });
    });
  });
});
