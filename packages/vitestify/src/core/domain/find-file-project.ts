import type { FileInfoWithProjects, Project } from './workspace';
import { relativePath } from '../models/relative-path';

/** Returns the innermost project of a file. */
export function findFileProject(file: FileInfoWithProjects): Project {
  return file.projects.reduce<Project>(
    (closest, project) =>
      closest.path === '.' || project.path.length > closest.path.length
        ? project
        : closest,
    { path: relativePath('.') },
  );
}
