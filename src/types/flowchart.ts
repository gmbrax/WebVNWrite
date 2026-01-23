// Position type for node coordinates
export type Position = {
  x: number;
  y: number;
};

// Condition type for conditional edges and choice options
export type Condition = {
  variableName: string;
  operator: '>' | '<' | '==' | '>=' | '<=' | '!=';
  value: number;
};

// DialogueNode type: represents character speech/dialogue
export type DialogueNode = {
  id: string;
  type: 'dialogue';
  position: Position;
  data: {
    speaker?: string;
    text: string;
  };
};

// Choice option type for ChoiceNode
export type ChoiceOption = {
  id: string;
  label: string;
  condition?: Condition;
};

// ChoiceNode type: represents branching decisions
export type ChoiceNode = {
  id: string;
  type: 'choice';
  position: Position;
  data: {
    prompt: string;
    options: ChoiceOption[];
  };
};

// VariableNode type: represents variable operations
export type VariableNode = {
  id: string;
  type: 'variable';
  position: Position;
  data: {
    variableName: string;
    operation: 'set' | 'add' | 'subtract';
    value: number;
  };
};

// Union type for all node types
export type FlowchartNode = DialogueNode | ChoiceNode | VariableNode;

// FlowchartEdge type: represents connections between nodes
export type FlowchartEdge = {
  id: string;
  source: string;
  sourceHandle?: string;
  target: string;
  targetHandle?: string;
  data?: {
    condition?: Condition;
  };
};

// FlowchartData type: represents the complete flowchart structure
export type FlowchartData = {
  nodes: FlowchartNode[];
  edges: FlowchartEdge[];
};
