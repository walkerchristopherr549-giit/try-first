import type { ScenarioDefinition } from './types';

export interface ValidationIssue {
  scenarioId: string;
  message: string;
}

export function validateScenarios(scenarios: ScenarioDefinition[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const seenScenarioIds = new Set<string>();

  for (const scenario of scenarios) {
    if (seenScenarioIds.has(scenario.id)) {
      issues.push({ scenarioId: scenario.id, message: `Duplicate scenario ID: ${scenario.id}` });
    }
    seenScenarioIds.add(scenario.id);

    const stepMap = new Map<string, (typeof scenario.steps)[number]>();
    for (const step of scenario.steps) {
      if (stepMap.has(step.id)) {
        issues.push({ scenarioId: scenario.id, message: `Duplicate step ID: ${step.id}` });
      }
      stepMap.set(step.id, step);
    }

    if (!stepMap.has(scenario.initialStepId)) {
      issues.push({
        scenarioId: scenario.id,
        message: `Initial step ID "${scenario.initialStepId}" not found in steps`,
      });
    }

    for (const step of scenario.steps) {
      for (const action of step.permittedActions) {
        const nextId = step.nextStates[action];
        if (!nextId) {
          issues.push({
            scenarioId: scenario.id,
            message: `Step "${step.id}" permits "${action}" but has no nextStates mapping`,
          });
        } else if (!stepMap.has(nextId)) {
          issues.push({
            scenarioId: scenario.id,
            message: `Step "${step.id}" action "${action}" points to missing step "${nextId}"`,
          });
        }
      }

      if (step.isTerminal && step.outcomeType === 'success' && !step.requiresReceipt) {
        issues.push({
          scenarioId: scenario.id,
          message: `Terminal success step "${step.id}" must declare requiresReceipt: true`,
        });
      }
    }

    // Asset checks
    const assetIds = new Set<string>();
    for (const asset of scenario.assets) {
      if (assetIds.has(asset.id)) {
        issues.push({ scenarioId: scenario.id, message: `Duplicate asset ID: ${asset.id}` });
      }
      assetIds.add(asset.id);
    }

    if (scenario.fixtures.assignmentPortal) {
      if (!assetIds.has(scenario.fixtures.assignmentPortal.expectedFileId)) {
        issues.push({
          scenarioId: scenario.id,
          message: `Expected assignment file "${scenario.fixtures.assignmentPortal.expectedFileId}" is missing from assets`,
        });
      }
    }

    if (scenario.fixtures.targetDirectoryId) {
      const found = scenario.fixtures.directoryListings?.some(
        (d) => d.id === scenario.fixtures.targetDirectoryId
      );
      if (!found) {
        issues.push({
          scenarioId: scenario.id,
          message: `Target directory ID "${scenario.fixtures.targetDirectoryId}" missing from directoryListings`,
        });
      }
    }

    // Reachability check via BFS for at least one success terminal step
    const visited = new Set<string>();
    const queue: string[] = stepMap.has(scenario.initialStepId) ? [scenario.initialStepId] : [];
    let reachableSuccess = false;

    while (queue.length > 0) {
      const currId = queue.shift()!;
      if (visited.has(currId)) continue;
      visited.add(currId);
      const curr = stepMap.get(currId);
      if (!curr) continue;
      if (curr.isTerminal && curr.outcomeType === 'success') {
        reachableSuccess = true;
      }
      for (const nextId of Object.values(curr.nextStates)) {
        if (nextId && !visited.has(nextId)) {
          queue.push(nextId);
        }
      }
    }

    if (!reachableSuccess) {
      issues.push({
        scenarioId: scenario.id,
        message: `No terminal success state is reachable from "${scenario.initialStepId}"`,
      });
    }
  }

  return issues;
}
