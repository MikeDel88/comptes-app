---
description: create a complete feature for a project in Angular 22 application following the best practices and using the latest features of Angular 22. The feature should include components, services, routing, state management, and any other necessary files. The code should be well-structured, maintainable, and follow Angular's style guide.
allowed-tools: Read, AskUserQuestion, Bash, WebSearch, Write
---

# Create a complete feature for an Angular 22 application following best practices and using the latest features of Angular 22. The feature should include components, services, routing, state management, and any other necessary files. The code should be well-structured, maintainable, and follow Angular's style guide.
To create a complete feature for an Angular 22 application, we will follow best practices and utilize the latest features of Angular. Let's assume we are creating a "User Management" feature that includes components for listing users, adding a new user, and editing user details. We will also implement services for data handling, routing for navigation, and state management using NgRx.

## Step 1: Generate the Component
First, we will generate a component.
```bash
ng g component c features/your-feature/component name-of-component
```

## Step 2: Generate the Service
Next, we will generate a service to handle data operations.
```bash
ng g s features/your-feature/service name-of-service
```

## Step 3: Set Up Routing
We will set up routing for our feature. Create a routing module for the feature.
```bash
ng g module features/your-feature/routes name-of-routes 
```

## Step 4: Creation of Models
We will create models to define the structure of our data. For example, we can create a `user.model.ts` file in the `models` folder.
```typescript
export interface User {
  id: number;
  name: string;
  email: string;
}
```
```bash
ng g module features/your-feature/models name-of-models 
```
