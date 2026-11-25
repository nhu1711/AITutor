# Backend rules

- Controllers only translate HTTP to/from DTOs; services own business rules.
- Validate request DTOs with Bean Validation and return structured errors through the central exception handler.
- Do not expose entities/persistence models from controllers or place SQL in controllers.
- Depend on service/repository interfaces so mock storage can be replaced without changing API behavior.
