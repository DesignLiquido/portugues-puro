import type { Config } from '@jest/types';

export default async (): Promise<Config.InitialOptions> => {
    return {
        verbose: true,
        modulePathIgnorePatterns: ['<rootDir>/dist/'],
        preset: 'ts-jest',
        transform: {
            '^.+\\.tsx?$': ['ts-jest', { tsconfig: '<rootDir>/testes/tsconfig.json' }]
        },
        testEnvironment: 'node',
        coverageReporters: ['json-summary', 'lcov', 'text', 'text-summary'],
        coveragePathIgnorePatterns: [

        ]
    };
};
