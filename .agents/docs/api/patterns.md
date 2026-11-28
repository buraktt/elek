[Back to the API README](README.md).

# Codebase patterns and conventions

This document outlines the common patterns and conventions used in this Go project. Adhering to these patterns will help maintain consistency and readability across the codebase.

## General Conventions

- **JSON Package**: Always use `encoding/json/v2` instead of the standard `encoding/json` for improved performance and features. This requires Go 1.21 or later. The repository sets `GOEXPERIMENT=jsonv2` in `mise.toml`.

## `cmd/api`

The `cmd/api` directory is the entry point for the API application.

- **`main.go`**: This file is responsible for:
  - Initializing the database connection.
  - Initializing the `data`, `service`, and `handler` layers.
  - Wiring together all the dependencies using dependency injection.
  - Setting up the HTTP server and routes.
- **`handler`**: This sub-directory contains the HTTP handlers.
  - Each handler is responsible for a specific domain (e.g., `user`, `question`).
  - Handlers define an interface and a struct that implements it.
  - They receive the service layer as a dependency.
  - They are responsible for parsing requests, calling the appropriate service methods, and writing the HTTP response.
- **`middleware`**: This sub-directory contains HTTP middleware.
  - Middleware is used for common functionality like authentication (`with_auth.go`).

## `pkg/service`

The `pkg/service` directory contains the business logic of the application.

- **Interfaces and Structs**: Each service defines an interface (e.g., `UserServiceInterface`) and a struct (e.g., `UserService`) that implements it.
- **Dependency Injection**: Services receive the `data` layer and other services as dependencies.
- **`SetSvc` method**: A `SetSvc` method is used to inject the main service container, allowing services to call each other. This is a crucial step in the initialization process.
- **Business Logic**: This is where the core business logic resides. Services orchestrate calls to the data layer and other services to perform complex operations.

## `pkg/data`

The `pkg/data` directory is the data access layer, responsible for all interactions with the database.

- **Repositories**: For each database collection, there is a corresponding repository (e.g., `UserRepository`).
- **Interfaces and Structs**: Each repository defines an interface and a struct that implements it.
- **Singleton Pattern**: Repositories are implemented as singletons using `sync.Once` to ensure only one instance is created per collection.
- **MongoDB Driver**: The official `mongo-driver` is used for all database operations.
- **`data.go`**: This file defines the main `DataInterface` and `Data` struct, which act as a container for all repositories.

## `pkg/model`

The `pkg/model` directory contains all the data structures used in the application.

- **Structs**: This directory contains Go structs that represent the data models (e.g., `User`, `Question`).
- **Serialization Tags**: Struct fields are annotated with `bson` and `json` tags for correct serialization to and from MongoDB and JSON.
- **Request/Response Models**: In addition to the main data models, there are also structs for API request and response bodies.

## `pkg/util`

The `pkg/util` directory contains utility packages and functions that are used across the application.

- **`database`**: Contains functions for connecting to the database.
- **`jwt`**: Contains functions for generating and validating JWTs.
- **`error_response`**: Contains helper functions for creating standardized error responses.
- **`aws`**: Contains helpers for interacting with AWS services like S3.

## `tests`

Testing is a critical part of this project. The following patterns are used:

- **`testify` library**: The `testify` library is used for assertions (`assert`) and test suites (`suite`).
- **Mocks**: Mocks are used to isolate the code under test. Mocks are generated for the data layer interfaces and are located in the `pkg/data/mocks` directory.
- **Test Suites**: Tests are organized into test suites for better structure and setup/teardown logic.
- **File Naming**: Test files are named with the `_test.go` suffix (e.g., `user_test.go`).
- **Coverage**: Aim for high test coverage for all new code.

## Bruno

This project uses [Bruno](https://www.usebruno.com/) for API testing and documentation. Each handler should have a corresponding `.bru` file.

### Best Practices

- **File Naming**: The `.bru` file should be named after the API endpoint it tests (e.g., `update_categories.bru`).
- **`meta` block**: The `meta` block should contain the `name`, `type` (http), and `seq` (sequence number for ordering).
- **`http` block**: The block for the http method (e.g. `post`, `get`) should contain the `url`, `body` type (e.g. `json`), and `auth` (usually `inherit`).
- **`body` block**: The `body` block should contain the request payload in the specified format.
