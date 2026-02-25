'use client'

import React, { useState, useEffect, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import {
  FiSettings, FiPlay, FiBarChart2, FiFileText, FiClock,
  FiAlertTriangle, FiCheckCircle, FiLock, FiSend, FiChevronRight,
  FiActivity, FiShield, FiTarget, FiTrendingUp, FiDownload,
  FiRefreshCw, FiChevronDown, FiChevronUp, FiX
} from 'react-icons/fi'

// ─── AGENT IDS ───────────────────────────────────────────────────────────────
const AGENT_IDS = {
  SIMULATION_DIRECTOR: '699f15d4ccc88fdc86a9f009',
  CRISIS_NARRATIVE: '699f158dffb707ebc4442fd7',
  PARTICIPANT_INTERACTION: '699f158d8330198bb4d923fb',
  COMPLIANCE_REGULATION: '699f158dd5b1b4a241025946',
  PERFORMANCE_EVALUATION: '699f15b8ccc88fdc86a9f007',
  DEBRIEF_REPORT: '699f15b8d2bd3731db26bd76',
}

// ─── TYPES ───────────────────────────────────────────────────────────────────
interface Inject {
  type: string
  title: string
  content: string
  severity: string
  timestamp: string
  source?: string
}

interface ChatMessage {
  id: string
  sender: 'user' | 'agent'
  text: string
  timestamp: string
  messageType?: string
  requiresDecision?: boolean
  decisionPrompt?: string
  availableActions?: string[]
  urgencyLevel?: string
  contextNotes?: string
}

interface Decision {
  phase: number
  action: string
  rationale: string
  riskRating: number
  confidence: number
  timestamp: string
  complianceResult?: ComplianceResult
}

interface ComplianceResult {
  compliance_score: number
  overall_assessment: string
  regulatory_references: Array<{
    framework: string
    requirement: string
    status: string
    detail: string
  }>
  violations: string[]
  recommendations: string[]
  risk_level: string
}

interface PhaseEvaluation {
  phase_evaluated: number
  phase_name: string
  overall_score: number
  decision_quality: { score: number; justification: string; key_decisions: string[] }
  response_timeliness: { score: number; justification: string; average_response_time: string }
  regulatory_compliance: { score: number; justification: string; frameworks_referenced: string[] }
  risk_identification: { score: number; justification: string; risks_detected: string[]; risks_missed: string[] }
  critical_misses: string[]
  improvement_recommendations: string[]
}

interface ReportData {
  report_title: string
  exercise_name: string
  executive_summary: string
  overall_score: number
  phase_scores: Array<{
    phase: number
    name: string
    overall: number
    decision_quality: number
    timeliness: number
    compliance: number
    risk_identification: number
  }>
  decision_patterns: Array<{ pattern: string; frequency: string; impact: string }>
  critical_misses: string[]
  strengths: string[]
  improvement_areas: string[]
  learning_recommendations: Array<{ area: string; recommendation: string; priority: string }>
  benchmark_comparison: string
}

interface ExerciseConfig {
  name: string
  roles: string[]
  difficulty: string
  phaseMinutes: number
  description: string
  objectives: string[]
}

type ScreenType = 'setup' | 'simulation' | 'evaluation' | 'reports'

// ─── CONSTANTS ───────────────────────────────────────────────────────────────
const PHASE_NAMES = [
  'Alpine Bank Liquidity Crisis',
  'Contagion Spread',
  'Insurance Sector Exposure',
  'Market Panic',
  'Resolution & Recovery',
]

const AVAILABLE_ROLES = ['Bank CEO', 'FINMA Regulator', 'Insurance CRO', 'Market Authority']

const LEARNING_OBJECTIVES = [
  'Crisis Response',
  'Regulatory Compliance',
  'Risk Assessment',
  'Cross-sector Analysis',
  'Communication',
]

const DEFAULT_ACTIONS = [
  'Reduce exposure immediately',
  'Monitor and wait',
  'Increase collateral requirements',
  'Escalate to board',
  'Issue regulatory notice',
  'Activate contingency plan',
  'Request emergency liquidity',
  'Suspend trading activities',
]

// ─── SAMPLE DATA ─────────────────────────────────────────────────────────────
const SAMPLE_INJECTS: Inject[] = [
  { type: 'NEWS', title: 'Alpine Bank Reports Unexpected Liquidity Shortfall', content: 'Alpine Bank has reported a significant shortfall in its liquidity coverage ratio, falling below the 100% regulatory minimum. Market sources indicate the bank may struggle to meet its overnight obligations. FINMA has been notified and is monitoring the situation closely.', severity: 'HIGH', timestamp: '09:15 CET', source: 'Swiss Financial Times' },
  { type: 'DATA', title: 'Interbank Lending Rates Spike 200bps', content: 'Swiss interbank overnight lending rates have jumped 200 basis points in early trading. Multiple counterparties are reporting increased margin calls. The Swiss National Bank is considering an emergency liquidity facility.', severity: 'CRITICAL', timestamp: '09:32 CET', source: 'Bloomberg Terminal' },
  { type: 'REGULATORY', title: 'FINMA Emergency Circular: Enhanced Monitoring', content: 'FINMA has issued an emergency circular requiring all Category 1 and 2 banks to submit enhanced liquidity reports within 4 hours. Failure to comply will result in supervisory action under Art. 29 FINMASA.', severity: 'HIGH', timestamp: '09:45 CET', source: 'FINMA Regulatory Feed' },
  { type: 'ALERT', title: 'Credit Default Swap Spreads Widening', content: 'CDS spreads on Alpine Bank senior debt have widened by 150bps. Insurance counterparties are reviewing their exposure. Market confidence is deteriorating rapidly.', severity: 'MEDIUM', timestamp: '10:00 CET', source: 'Risk Analytics' },
]

const SAMPLE_CHAT: ChatMessage[] = [
  { id: 's1', sender: 'agent', text: 'URGENT: Alpine Bank\'s overnight lending rate has spiked 200bps. As Bank CEO, your institution has CHF 2.4 billion in direct exposure. The FINMA emergency circular requires enhanced reporting within 4 hours. What is your immediate response?', timestamp: '09:35 CET', messageType: 'crisis_inject', requiresDecision: true, decisionPrompt: 'What immediate action do you take regarding Alpine Bank exposure?', availableActions: ['Reduce exposure immediately', 'Monitor and wait', 'Increase collateral requirements', 'Escalate to board'], urgencyLevel: 'HIGH', contextNotes: 'Phase 1 checkpoint approaching' },
  { id: 's2', sender: 'user', text: 'I want to immediately convene an emergency board call and simultaneously begin reducing our Alpine Bank exposure by 50%. We should also prepare the enhanced liquidity report for FINMA.', timestamp: '09:38 CET' },
  { id: 's3', sender: 'agent', text: 'Acknowledged. Your multi-pronged approach shows strong crisis management instincts. The board call has been convened. However, rapidly reducing 50% of CHF 2.4B exposure may trigger further market panic. Consider: (1) The interbank market is already stressed. (2) Large sell orders will be visible to other market participants. (3) FINMA may view aggressive position reduction as a sign of deeper problems. How do you want to manage the execution of this exposure reduction?', timestamp: '09:40 CET', messageType: 'follow_up', requiresDecision: false, urgencyLevel: 'MEDIUM' },
]

const SAMPLE_DECISIONS: Decision[] = [
  { phase: 1, action: 'Reduce exposure by 50% + Emergency board call', rationale: 'Immediate risk reduction while maintaining governance oversight.', riskRating: 4, confidence: 72, timestamp: '09:42 CET', complianceResult: { compliance_score: 75, overall_assessment: 'Decision partially aligns with FINMA crisis management protocols. Appropriate escalation triggered, but exposure reduction speed may cause secondary market effects.', regulatory_references: [{ framework: 'FINMA Circular 2017/01', requirement: 'Liquidity monitoring and reporting', status: 'COMPLIANT', detail: 'Appropriate escalation triggered' }, { framework: 'Basel III LCR', requirement: 'Maintain LCR above 100%', status: 'PARTIAL', detail: 'Action addresses LCR but timing concerns exist' }], violations: ['Delayed reporting to supervisory authority', 'No formal market impact assessment conducted'], recommendations: ['Immediate FINMA notification required under Art. 29 FINMASA', 'Conduct market impact assessment before large position changes'], risk_level: 'MEDIUM' } },
]

const SAMPLE_EVALUATION: PhaseEvaluation = {
  phase_evaluated: 1,
  phase_name: 'Alpine Bank Liquidity Crisis',
  overall_score: 72,
  decision_quality: { score: 75, justification: 'Appropriate initial response with board escalation, but delayed execution. The 50% exposure reduction was aggressive but showed decisiveness.', key_decisions: ['Reduced Alpine Bank exposure by 50%', 'Convened emergency board call', 'Initiated FINMA reporting'] },
  response_timeliness: { score: 65, justification: 'Decision submitted 3 minutes after the critical inject. While within acceptable parameters, faster response would have reduced potential losses.', average_response_time: '4.2 minutes' },
  regulatory_compliance: { score: 80, justification: 'Strong alignment with FINMA protocols. Proactive reporting demonstrates regulatory awareness. Minor gap in formal documentation.', frameworks_referenced: ['FINMA Circular 2017/01', 'Basel III LCR', 'Art. 29 FINMASA'] },
  risk_identification: { score: 68, justification: 'Identified primary liquidity risk and counterparty exposure. Missed secondary contagion pathways through insurance sector.', risks_detected: ['Alpine Bank liquidity risk', 'Direct counterparty exposure', 'Regulatory compliance risk'], risks_missed: ['Interbank exposure chain', 'Insurance sector cross-contamination', 'Market confidence spiral'] },
  critical_misses: ['Failed to identify counterparty exposure to Insurance Group B', 'No contagion analysis performed'],
  improvement_recommendations: ['Review contagion analysis frameworks', 'Implement rapid market impact assessment protocols'],
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function formatInline(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-medium">{part}</strong> : part
  )
}

function renderMarkdown(text: string): React.ReactNode {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-medium text-sm mt-3 mb-1 tracking-wider">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-medium text-base mt-3 mb-1 tracking-wider">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-medium text-lg mt-4 mb-2 tracking-wider">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm leading-relaxed">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Date.now().toString(36)
}

function getInjectIcon(type: string): React.ReactNode {
  const t = (type || '').toUpperCase()
  if (t.includes('NEWS') || t.includes('REPORT')) return <FiFileText className="w-4 h-4" />
  if (t.includes('DATA') || t.includes('MARKET')) return <FiActivity className="w-4 h-4" />
  if (t.includes('ALERT') || t.includes('WARNING')) return <FiAlertTriangle className="w-4 h-4" />
  if (t.includes('REGULATORY') || t.includes('COMPLIANCE')) return <FiShield className="w-4 h-4" />
  return <FiFileText className="w-4 h-4" />
}

function getSeverityColor(severity: string): string {
  const s = (severity || '').toUpperCase()
  if (s === 'LOW') return 'bg-muted text-muted-foreground'
  if (s === 'MEDIUM') return 'bg-blue-900/40 text-blue-300 border-blue-800/50'
  if (s === 'HIGH') return 'bg-amber-900/40 text-amber-300 border-amber-800/50'
  if (s === 'CRITICAL') return 'bg-red-900/40 text-red-300 border-red-800/50'
  return 'bg-muted text-muted-foreground'
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

// ─── ERROR BOUNDARY ──────────────────────────────────────────────────────────
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-medium mb-2 tracking-wider">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground text-sm tracking-wider">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── SCORE CIRCLE ────────────────────────────────────────────────────────────
function ScoreCircle({ score, size = 80, label, icon }: { score: number; size?: number; label: string; icon: React.ReactNode }) {
  const radius = (size - 8) / 2
  const circumference = 2 * Math.PI * radius
  const safeScore = typeof score === 'number' ? Math.min(score, 100) : 0
  const strokeDashoffset = circumference - (safeScore / 100) * circumference

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform -rotate-90">
          <circle cx={size / 2} cy={size / 2} r={radius} stroke="hsl(var(--secondary))" strokeWidth="4" fill="none" />
          <circle cx={size / 2} cy={size / 2} r={radius} stroke="hsl(var(--primary))" strokeWidth="4" fill="none" strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} strokeLinecap="butt" className="transition-all duration-1000" />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-lg font-medium">{safeScore}</span>
        </div>
      </div>
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground tracking-wider uppercase">
        {icon}
        <span>{label}</span>
      </div>
    </div>
  )
}

// ─── INJECT CARD ─────────────────────────────────────────────────────────────
function InjectCard({ inject }: { inject: Inject }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <Card className="border-border bg-card transition-all duration-300 hover:border-primary/30">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className="mt-0.5 text-primary">{getInjectIcon(inject.type)}</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <Badge className={getSeverityColor(inject.severity)} variant="outline">{inject.severity || 'INFO'}</Badge>
                <span className="text-xs text-muted-foreground tracking-wider uppercase">{inject.type}</span>
                <span className="text-xs text-muted-foreground">{inject.timestamp}</span>
              </div>
              <h4 className="text-sm font-medium tracking-wide mb-1">{inject.title}</h4>
              {expanded ? (
                <p className="text-sm text-muted-foreground leading-relaxed">{inject.content}</p>
              ) : (
                <p className="text-sm text-muted-foreground leading-relaxed line-clamp-2">{inject.content}</p>
              )}
              {inject.source && <p className="text-xs text-muted-foreground mt-1 italic">Source: {inject.source}</p>}
            </div>
          </div>
          <Button variant="ghost" size="sm" className="shrink-0 h-6 w-6 p-0" onClick={() => setExpanded(!expanded)}>
            {expanded ? <FiChevronUp className="w-3 h-3" /> : <FiChevronDown className="w-3 h-3" />}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

// ─── SIDEBAR ─────────────────────────────────────────────────────────────────
function AppSidebar({
  currentScreen,
  setCurrentScreen,
  isSimActive,
  currentPhase,
  timeRemaining,
  activeAgentId,
}: {
  currentScreen: ScreenType
  setCurrentScreen: (s: ScreenType) => void
  isSimActive: boolean
  currentPhase: number
  timeRemaining: number
  activeAgentId: string | null
}) {
  const navItems: { id: ScreenType; label: string; icon: React.ReactNode; enabled: boolean }[] = [
    { id: 'setup', label: 'SETUP', icon: <FiSettings className="w-4 h-4" />, enabled: true },
    { id: 'simulation', label: 'SIMULATION', icon: <FiPlay className="w-4 h-4" />, enabled: isSimActive },
    { id: 'evaluation', label: 'EVALUATION', icon: <FiBarChart2 className="w-4 h-4" />, enabled: true },
    { id: 'reports', label: 'REPORTS', icon: <FiFileText className="w-4 h-4" />, enabled: true },
  ]

  const agentList = [
    { id: AGENT_IDS.SIMULATION_DIRECTOR, name: 'Director', purpose: 'Orchestration' },
    { id: AGENT_IDS.CRISIS_NARRATIVE, name: 'Narrative', purpose: 'Crisis Content' },
    { id: AGENT_IDS.PARTICIPANT_INTERACTION, name: 'Interaction', purpose: 'Chat & Decisions' },
    { id: AGENT_IDS.COMPLIANCE_REGULATION, name: 'Compliance', purpose: 'Regulatory Eval' },
    { id: AGENT_IDS.PERFORMANCE_EVALUATION, name: 'Performance', purpose: 'Scoring' },
    { id: AGENT_IDS.DEBRIEF_REPORT, name: 'Debrief', purpose: 'Report Gen' },
  ]

  return (
    <div className="w-64 min-h-screen border-r border-border flex flex-col shrink-0" style={{ background: 'hsl(var(--sidebar-background))' }}>
      <div className="p-6 border-b border-border">
        <h1 className="text-primary text-sm font-medium tracking-[0.3em] leading-tight">PROJECT FIREBREAK</h1>
        <p className="text-xs text-muted-foreground tracking-widest mt-1 uppercase">FINMA Crisis Simulation</p>
      </div>

      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => item.enabled && setCurrentScreen(item.id)}
            disabled={!item.enabled}
            className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs tracking-widest uppercase transition-all duration-200 ${currentScreen === item.id ? 'bg-primary/10 text-primary border-l-2 border-primary' : item.enabled ? 'text-foreground/70 hover:text-foreground hover:bg-secondary/50 border-l-2 border-transparent' : 'text-muted-foreground/40 cursor-not-allowed border-l-2 border-transparent'}`}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.id === 'simulation' && !item.enabled && <FiLock className="w-3 h-3 ml-auto" />}
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-border">
        <p className="text-xs text-muted-foreground tracking-wider uppercase mb-2">Agent Status</p>
        <div className="space-y-1">
          {agentList.map((agent) => (
            <div key={agent.id} className="flex items-center gap-2 py-0.5">
              <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeAgentId === agent.id ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground/30'}`} />
              <span className="text-xs text-muted-foreground truncate">{agent.name}</span>
              <span className="text-xs text-muted-foreground/50 ml-auto shrink-0">{agent.purpose}</span>
            </div>
          ))}
        </div>
      </div>

      {isSimActive && (
        <div className="p-4 border-t border-border">
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="outline" className="text-xs tracking-wider">PHASE {currentPhase}</Badge>
          </div>
          <p className="text-xs text-muted-foreground truncate">{PHASE_NAMES[currentPhase - 1] ?? 'Unknown Phase'}</p>
          <div className="flex items-center gap-1.5 mt-2 text-primary">
            <FiClock className="w-3 h-3" />
            <span className="text-sm font-mono tracking-wider">{formatTime(timeRemaining)}</span>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── SETUP SCREEN ────────────────────────────────────────────────────────────
function SetupScreen({
  config,
  setConfig,
  onLaunch,
  loading,
  error,
  sampleMode,
}: {
  config: ExerciseConfig
  setConfig: React.Dispatch<React.SetStateAction<ExerciseConfig>>
  onLaunch: () => void
  loading: boolean
  error: string | null
  sampleMode: boolean
}) {
  const [savedExercises, setSavedExercises] = useState<Array<{ name: string; date: string; status: string }>>([])

  useEffect(() => {
    try {
      const stored = localStorage.getItem('firebreak_exercises')
      if (stored) setSavedExercises(JSON.parse(stored))
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    if (sampleMode) {
      setConfig({
        name: 'Crisis Simulation Alpha',
        roles: ['Bank CEO', 'FINMA Regulator'],
        difficulty: 'Advanced',
        phaseMinutes: 15,
        description: 'Full-scale crisis simulation testing cross-sector contagion response, regulatory compliance under pressure, and multi-stakeholder coordination during a systemic banking crisis originating from Alpine Bank.',
        objectives: ['Crisis Response', 'Regulatory Compliance', 'Risk Assessment', 'Cross-sector Analysis'],
      })
    }
  }, [sampleMode, setConfig])

  const toggleRole = (role: string) => {
    setConfig(prev => ({
      ...prev,
      roles: prev.roles.includes(role) ? prev.roles.filter(r => r !== role) : [...prev.roles, role],
    }))
  }

  const toggleObjective = (obj: string) => {
    setConfig(prev => ({
      ...prev,
      objectives: prev.objectives.includes(obj) ? prev.objectives.filter(o => o !== obj) : [...prev.objectives, obj],
    }))
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-3xl mx-auto p-8 space-y-8">
        <div>
          <h2 className="text-2xl font-light tracking-[0.2em] uppercase">Exercise Setup</h2>
          <p className="text-sm text-muted-foreground mt-1 tracking-wider">Configure and launch a new crisis simulation exercise</p>
        </div>

        <Card className="border-border bg-card">
          <CardContent className="p-6 space-y-6">
            <div className="space-y-2">
              <Label className="text-xs tracking-widest uppercase text-muted-foreground">Exercise Name</Label>
              <Input
                placeholder="e.g. Crisis Simulation Alpha"
                value={config.name}
                onChange={(e) => setConfig(prev => ({ ...prev, name: e.target.value }))}
                className="bg-secondary/30 border-border text-foreground"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs tracking-widest uppercase text-muted-foreground">Participant Roles</Label>
              <div className="grid grid-cols-2 gap-3">
                {AVAILABLE_ROLES.map((role) => (
                  <label key={role} className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={config.roles.includes(role)}
                      onCheckedChange={() => toggleRole(role)}
                    />
                    <span className="text-sm tracking-wide">{role}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs tracking-widest uppercase text-muted-foreground">Difficulty Level</Label>
              <div className="flex gap-2">
                {['Standard', 'Advanced', 'Expert'].map((d) => (
                  <Button
                    key={d}
                    variant={config.difficulty === d ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setConfig(prev => ({ ...prev, difficulty: d }))}
                    className={`text-xs tracking-widest uppercase ${config.difficulty === d ? 'bg-primary text-primary-foreground' : ''}`}
                  >
                    {d}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs tracking-widest uppercase text-muted-foreground">Phase Timing: {config.phaseMinutes} minutes per phase</Label>
              <Slider
                value={[config.phaseMinutes]}
                onValueChange={(v) => setConfig(prev => ({ ...prev, phaseMinutes: v[0] }))}
                min={5}
                max={30}
                step={1}
                className="mt-2"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>5 min</span>
                <span>30 min</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs tracking-widest uppercase text-muted-foreground">Exercise Description</Label>
              <Textarea
                placeholder="Describe the exercise scenario and objectives..."
                value={config.description}
                onChange={(e) => setConfig(prev => ({ ...prev, description: e.target.value }))}
                className="bg-secondary/30 border-border text-foreground min-h-[100px]"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs tracking-widest uppercase text-muted-foreground">Learning Objectives</Label>
              <div className="grid grid-cols-2 gap-3">
                {LEARNING_OBJECTIVES.map((obj) => (
                  <label key={obj} className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={config.objectives.includes(obj)}
                      onCheckedChange={() => toggleObjective(obj)}
                    />
                    <span className="text-sm tracking-wide">{obj}</span>
                  </label>
                ))}
              </div>
            </div>

            {error && (
              <Alert variant="destructive">
                <FiAlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button
              onClick={onLaunch}
              disabled={loading || !config.name.trim() || config.roles.length === 0}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90 tracking-widest uppercase text-xs py-6"
            >
              {loading ? (
                <span className="flex items-center gap-2"><FiRefreshCw className="w-4 h-4 animate-spin" /> Initializing Simulation...</span>
              ) : (
                <span className="flex items-center gap-2"><FiPlay className="w-4 h-4" /> Launch Simulation</span>
              )}
            </Button>
          </CardContent>
        </Card>

        {savedExercises.length > 0 && (
          <Card className="border-border bg-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground font-normal">Previous Exercises</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 space-y-2">
              {savedExercises.map((ex, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                  <div>
                    <p className="text-sm tracking-wide">{ex.name}</p>
                    <p className="text-xs text-muted-foreground">{ex.date}</p>
                  </div>
                  <Badge variant="outline" className="text-xs tracking-wider">{ex.status}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

// ─── SIMULATION SCREEN ───────────────────────────────────────────────────────
function SimulationScreen({
  config,
  currentPhase,
  setCurrentPhase,
  injects,
  setInjects,
  chatMessages,
  setChatMessages,
  decisions,
  setDecisions,
  complianceResults,
  setComplianceResults,
  sessionId,
  setActiveAgentId,
  timeRemaining,
}: {
  config: ExerciseConfig
  currentPhase: number
  setCurrentPhase: React.Dispatch<React.SetStateAction<number>>
  injects: Inject[]
  setInjects: React.Dispatch<React.SetStateAction<Inject[]>>
  chatMessages: ChatMessage[]
  setChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>
  decisions: Decision[]
  setDecisions: React.Dispatch<React.SetStateAction<Decision[]>>
  complianceResults: ComplianceResult[]
  setComplianceResults: React.Dispatch<React.SetStateAction<ComplianceResult[]>>
  sessionId: string
  setActiveAgentId: (id: string | null) => void
  timeRemaining: number
}) {
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [showDecisionPanel, setShowDecisionPanel] = useState(false)
  const [decisionAction, setDecisionAction] = useState('')
  const [decisionRationale, setDecisionRationale] = useState('')
  const [decisionRisk, setDecisionRisk] = useState(3)
  const [decisionConfidence, setDecisionConfidence] = useState(50)
  const [decisionLoading, setDecisionLoading] = useState(false)
  const [advanceLoading, setAdvanceLoading] = useState(false)
  const [latestCompliance, setLatestCompliance] = useState<ComplianceResult | null>(null)
  const [showCompliance, setShowCompliance] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)

  const lastRequiresDecision = chatMessages.filter(m => m.sender === 'agent' && m.requiresDecision).pop()
  const availableActions = Array.isArray(lastRequiresDecision?.availableActions) && lastRequiresDecision.availableActions.length > 0 ? lastRequiresDecision.availableActions : DEFAULT_ACTIONS

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages])

  const handleSendChat = async () => {
    if (!chatInput.trim() || chatLoading) return
    const userMsg: ChatMessage = {
      id: generateId(),
      sender: 'user',
      text: chatInput,
      timestamp: new Date().toLocaleTimeString('en-CH', { hour: '2-digit', minute: '2-digit' }) + ' CET',
    }
    setChatMessages(prev => [...prev, userMsg])
    const msgText = chatInput
    setChatInput('')
    setChatLoading(true)
    setActiveAgentId(AGENT_IDS.PARTICIPANT_INTERACTION)

    try {
      const recentInjects = injects.slice(0, 3).map(inj => ({ type: inj.type, title: inj.title, severity: inj.severity }))
      const message = `[Phase ${currentPhase}: ${PHASE_NAMES[currentPhase - 1] ?? 'Unknown'}] [Role: ${config.roles[0] ?? 'Participant'}] Participant message: "${msgText}". Context: ${JSON.stringify(recentInjects)}`
      const result = await callAIAgent(message, AGENT_IDS.PARTICIPANT_INTERACTION, { session_id: sessionId })

      if (result.success) {
        const data = result?.response?.result ?? {}
        const agentMsg: ChatMessage = {
          id: generateId(),
          sender: 'agent',
          text: data?.message ?? result?.response?.message ?? 'Response received.',
          timestamp: new Date().toLocaleTimeString('en-CH', { hour: '2-digit', minute: '2-digit' }) + ' CET',
          messageType: data?.message_type,
          requiresDecision: data?.requires_decision === true,
          decisionPrompt: data?.decision_prompt,
          availableActions: Array.isArray(data?.available_actions) ? data.available_actions : undefined,
          urgencyLevel: data?.urgency_level,
          contextNotes: data?.context_notes,
        }
        setChatMessages(prev => [...prev, agentMsg])
        if (data?.requires_decision === true) setShowDecisionPanel(true)
      } else {
        setChatMessages(prev => [...prev, { id: generateId(), sender: 'agent', text: 'Unable to process your message. Please try again.', timestamp: new Date().toLocaleTimeString('en-CH', { hour: '2-digit', minute: '2-digit' }) + ' CET' }])
      }
    } catch {
      setChatMessages(prev => [...prev, { id: generateId(), sender: 'agent', text: 'Communication error. Please retry.', timestamp: new Date().toLocaleTimeString('en-CH', { hour: '2-digit', minute: '2-digit' }) + ' CET' }])
    } finally {
      setChatLoading(false)
      setActiveAgentId(null)
    }
  }

  const handleSubmitDecision = async () => {
    if (!decisionAction.trim() || !decisionRationale.trim() || decisionLoading) return
    setDecisionLoading(true)
    setActiveAgentId(AGENT_IDS.COMPLIANCE_REGULATION)
    setStatusMsg(null)

    try {
      const message = `Evaluate this decision for Phase ${currentPhase} (${PHASE_NAMES[currentPhase - 1] ?? 'Unknown'}): Action: ${decisionAction}. Rationale: ${decisionRationale}. Risk Assessment: ${decisionRisk}/5. Confidence: ${decisionConfidence}%. Participant Role: ${config.roles[0] ?? 'Participant'}.`
      const result = await callAIAgent(message, AGENT_IDS.COMPLIANCE_REGULATION, { session_id: sessionId })

      const newDecision: Decision = {
        phase: currentPhase,
        action: decisionAction,
        rationale: decisionRationale,
        riskRating: decisionRisk,
        confidence: decisionConfidence,
        timestamp: new Date().toLocaleTimeString('en-CH', { hour: '2-digit', minute: '2-digit' }) + ' CET',
      }

      if (result.success) {
        const data = result?.response?.result ?? {}
        const compResult: ComplianceResult = {
          compliance_score: typeof data?.compliance_score === 'number' ? data.compliance_score : 0,
          overall_assessment: data?.overall_assessment ?? '',
          regulatory_references: Array.isArray(data?.regulatory_references) ? data.regulatory_references : [],
          violations: Array.isArray(data?.violations) ? data.violations : [],
          recommendations: Array.isArray(data?.recommendations) ? data.recommendations : [],
          risk_level: data?.risk_level ?? 'UNKNOWN',
        }
        newDecision.complianceResult = compResult
        setLatestCompliance(compResult)
        setShowCompliance(true)
        setComplianceResults(prev => [...prev, compResult])
        setStatusMsg('Decision evaluated successfully')
      } else {
        setStatusMsg('Decision recorded but compliance evaluation failed')
      }

      setDecisions(prev => [...prev, newDecision])
      setDecisionAction('')
      setDecisionRationale('')
      setDecisionRisk(3)
      setDecisionConfidence(50)
    } catch {
      setStatusMsg('Error submitting decision')
    } finally {
      setDecisionLoading(false)
      setActiveAgentId(null)
    }
  }

  const handleAdvancePhase = async () => {
    if (currentPhase >= 5 || advanceLoading) return
    setAdvanceLoading(true)
    setActiveAgentId(AGENT_IDS.SIMULATION_DIRECTOR)
    setStatusMsg(null)

    try {
      const phaseDecisions = decisions.filter(d => d.phase === currentPhase)
      const decisionsSummary = phaseDecisions.map(d => d.action).join('; ') || 'No formal decisions submitted'
      const lastScore = complianceResults.length > 0 ? complianceResults[complianceResults.length - 1]?.compliance_score ?? 'N/A' : 'N/A'

      const message = `Advance to Phase ${currentPhase + 1}. Previous phase summary: Decisions made: ${decisionsSummary}. Compliance score: ${lastScore}. Continue the crisis simulation with escalated scenario.`
      const result = await callAIAgent(message, AGENT_IDS.SIMULATION_DIRECTOR, { session_id: sessionId })

      if (result.success) {
        const data = result?.response?.result ?? {}
        const newInjects = Array.isArray(data?.injects) ? data.injects : []
        if (newInjects.length > 0) {
          setInjects(prev => [...newInjects, ...prev])
        }
        const nextPhase = currentPhase + 1
        setCurrentPhase(Math.min(nextPhase, 5))
        setShowDecisionPanel(false)
        setShowCompliance(false)
        setLatestCompliance(null)

        if (data?.narrative_summary || data?.phase_transition_narrative) {
          const transitionMsg: ChatMessage = {
            id: generateId(),
            sender: 'agent',
            text: `**Phase ${nextPhase}: ${PHASE_NAMES[nextPhase - 1] ?? 'Next Phase'}**\n\n${data?.phase_transition_narrative ?? data?.narrative_summary ?? 'The situation has escalated.'}${data?.participant_guidance ? '\n\n**Guidance:** ' + data.participant_guidance : ''}`,
            timestamp: new Date().toLocaleTimeString('en-CH', { hour: '2-digit', minute: '2-digit' }) + ' CET',
            messageType: 'phase_transition',
          }
          setChatMessages(prev => [...prev, transitionMsg])
        }
        setStatusMsg(`Advanced to Phase ${nextPhase}`)
      } else {
        setStatusMsg('Failed to advance phase')
      }
    } catch {
      setStatusMsg('Error advancing phase')
    } finally {
      setAdvanceLoading(false)
      setActiveAgentId(null)
    }
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Phase Timeline */}
      <div className="border-b border-border p-4 bg-card/50 shrink-0">
        <div className="flex items-center gap-1">
          {PHASE_NAMES.map((name, i) => {
            const phaseNum = i + 1
            const isCurrent = phaseNum === currentPhase
            const isCompleted = phaseNum < currentPhase
            const isLocked = phaseNum > currentPhase
            return (
              <React.Fragment key={i}>
                <div className={`flex items-center gap-2 px-3 py-2 flex-1 min-w-0 ${isCurrent ? 'bg-primary/10 border border-primary/30' : isCompleted ? 'bg-secondary/50' : 'opacity-40'}`}>
                  <div className="shrink-0">
                    {isCompleted ? <FiCheckCircle className="w-4 h-4 text-green-400" /> : isLocked ? <FiLock className="w-3.5 h-3.5 text-muted-foreground" /> : <span className="w-5 h-5 flex items-center justify-center text-xs font-medium text-primary border border-primary">{phaseNum}</span>}
                  </div>
                  <div className="min-w-0 hidden lg:block">
                    <p className={`text-xs tracking-wider truncate ${isCurrent ? 'text-primary font-medium' : isCompleted ? 'text-foreground/70' : 'text-muted-foreground'}`}>{name}</p>
                  </div>
                </div>
                {i < 4 && <FiChevronRight className="w-3 h-3 text-muted-foreground shrink-0" />}
              </React.Fragment>
            )
          })}
          <div className="shrink-0 ml-2 flex items-center gap-1.5 text-primary">
            <FiClock className="w-4 h-4" />
            <span className="text-sm font-mono tracking-wider">{formatTime(timeRemaining)}</span>
          </div>
        </div>
      </div>

      {/* Main Content: Two Columns */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* Left Panel: Inject Feed */}
        <div className="w-[58%] border-r border-border flex flex-col min-h-0">
          <div className="p-4 border-b border-border flex items-center justify-between shrink-0">
            <h3 className="text-xs tracking-widest uppercase text-muted-foreground">Crisis Inject Feed</h3>
            <Badge variant="outline" className="text-xs">{injects.length} Injects</Badge>
          </div>
          <ScrollArea className="flex-1">
            <div className="p-4 space-y-3">
              {injects.length === 0 ? (
                <div className="text-center py-12">
                  <FiActivity className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground tracking-wider">Awaiting crisis injects...</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Injects will appear as the simulation progresses</p>
                </div>
              ) : (
                injects.map((inject, i) => <InjectCard key={i} inject={inject} />)
              )}
            </div>
          </ScrollArea>
        </div>

        {/* Right Panel: Chat + Decision */}
        <div className="w-[42%] flex flex-col min-h-0">
          {/* Chat Area */}
          <div className="flex-1 flex flex-col min-h-0">
            <div className="p-4 border-b border-border shrink-0">
              <h3 className="text-xs tracking-widest uppercase text-muted-foreground">Participant Interaction</h3>
            </div>
            <ScrollArea className="flex-1">
              <div className="p-4 space-y-3">
                {chatMessages.length === 0 ? (
                  <div className="text-center py-8">
                    <FiSend className="w-6 h-6 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground tracking-wider">Begin the dialogue</p>
                    <p className="text-xs text-muted-foreground/60 mt-1">Send a message to engage with the crisis scenario</p>
                  </div>
                ) : (
                  chatMessages.map((msg) => (
                    <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] px-3 py-2.5 ${msg.sender === 'user' ? 'bg-primary/20 border border-primary/30' : 'bg-secondary/50 border border-border'}`}>
                        {msg.urgencyLevel && (
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <Badge className={getSeverityColor(msg.urgencyLevel)} variant="outline">{msg.urgencyLevel}</Badge>
                            {msg.messageType && <span className="text-xs text-muted-foreground uppercase tracking-wider">{(msg.messageType ?? '').replace(/_/g, ' ')}</span>}
                          </div>
                        )}
                        <div className="text-sm leading-relaxed">{renderMarkdown(msg.text)}</div>
                        {msg.requiresDecision && msg.decisionPrompt && (
                          <div className="mt-2 pt-2 border-t border-border/50">
                            <p className="text-xs text-primary tracking-wider uppercase flex items-center gap-1"><FiTarget className="w-3 h-3" /> Decision Required</p>
                            <p className="text-xs text-muted-foreground mt-1">{msg.decisionPrompt}</p>
                          </div>
                        )}
                        {msg.contextNotes && <p className="text-xs text-muted-foreground/60 mt-1.5 italic">{msg.contextNotes}</p>}
                        <p className="text-xs text-muted-foreground/50 mt-1">{msg.timestamp}</p>
                      </div>
                    </div>
                  ))
                )}
                {chatLoading && (
                  <div className="flex justify-start">
                    <div className="bg-secondary/50 border border-border px-3 py-2.5 flex items-center gap-2">
                      <FiRefreshCw className="w-3 h-3 animate-spin text-muted-foreground" />
                      <span className="text-xs text-muted-foreground tracking-wider">Processing...</span>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
            </ScrollArea>
            <div className="p-3 border-t border-border flex gap-2 shrink-0">
              <Input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendChat(); } }}
                placeholder="Enter your response..."
                className="bg-secondary/30 border-border text-sm"
                disabled={chatLoading}
              />
              <Button onClick={handleSendChat} disabled={chatLoading || !chatInput.trim()} size="sm" className="bg-primary text-primary-foreground shrink-0">
                <FiSend className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Decision Panel Toggle */}
          <div className="border-t border-border shrink-0">
            <button onClick={() => setShowDecisionPanel(!showDecisionPanel)} className="w-full p-3 flex items-center justify-between text-xs tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors">
              <span className="flex items-center gap-2"><FiTarget className="w-3.5 h-3.5" /> Decision Submission</span>
              {showDecisionPanel ? <FiChevronUp className="w-3.5 h-3.5" /> : <FiChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showDecisionPanel && (
              <div className="p-4 pt-0 space-y-3 border-t border-border/50 max-h-[300px] overflow-y-auto">
                <div className="space-y-1.5">
                  <Label className="text-xs tracking-wider uppercase text-muted-foreground">Action</Label>
                  <Select value={decisionAction} onValueChange={setDecisionAction}>
                    <SelectTrigger className="bg-secondary/30 border-border text-sm">
                      <SelectValue placeholder="Select action..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableActions.map((action, i) => (
                        <SelectItem key={i} value={action}>{action}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs tracking-wider uppercase text-muted-foreground">Rationale</Label>
                  <Textarea
                    value={decisionRationale}
                    onChange={(e) => setDecisionRationale(e.target.value)}
                    placeholder="Explain your reasoning..."
                    className="bg-secondary/30 border-border text-sm min-h-[60px]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs tracking-wider uppercase text-muted-foreground">Risk: {decisionRisk}/5</Label>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((r) => (
                        <button
                          key={r}
                          onClick={() => setDecisionRisk(r)}
                          className={`w-8 h-8 text-xs border ${decisionRisk >= r ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary/50'} transition-colors`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs tracking-wider uppercase text-muted-foreground">Confidence: {decisionConfidence}%</Label>
                    <Slider
                      value={[decisionConfidence]}
                      onValueChange={(v) => setDecisionConfidence(v[0])}
                      min={0}
                      max={100}
                      step={5}
                    />
                  </div>
                </div>

                <Button
                  onClick={handleSubmitDecision}
                  disabled={decisionLoading || !decisionAction.trim() || !decisionRationale.trim()}
                  className="w-full bg-primary text-primary-foreground text-xs tracking-widest uppercase"
                  size="sm"
                >
                  {decisionLoading ? <span className="flex items-center gap-2"><FiRefreshCw className="w-3 h-3 animate-spin" /> Evaluating...</span> : 'Submit Decision'}
                </Button>

                {statusMsg && <p className="text-xs text-muted-foreground text-center">{statusMsg}</p>}
              </div>
            )}

            {/* Compliance Result */}
            {showCompliance && latestCompliance && (
              <Collapsible defaultOpen className="border-t border-border">
                <CollapsibleTrigger className="w-full p-3 flex items-center justify-between text-xs tracking-widest uppercase text-muted-foreground hover:text-foreground">
                  <span className="flex items-center gap-2"><FiShield className="w-3.5 h-3.5" /> Compliance: {latestCompliance.compliance_score}/100</span>
                  <FiChevronDown className="w-3.5 h-3.5" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-4 pb-4 space-y-3 max-h-[250px] overflow-y-auto">
                  <div className="flex items-center gap-3">
                    <div className="text-2xl font-light text-primary">{latestCompliance.compliance_score}</div>
                    <Badge className={getSeverityColor(latestCompliance.risk_level)} variant="outline">{latestCompliance.risk_level}</Badge>
                  </div>
                  {latestCompliance.overall_assessment && (
                    <div className="text-sm text-muted-foreground leading-relaxed">{renderMarkdown(latestCompliance.overall_assessment)}</div>
                  )}
                  {Array.isArray(latestCompliance.regulatory_references) && latestCompliance.regulatory_references.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs tracking-wider uppercase text-muted-foreground">Regulatory References</p>
                      {latestCompliance.regulatory_references.map((ref, i) => (
                        <div key={i} className="flex items-start gap-2 text-xs py-1 border-b border-border/50 last:border-0">
                          <Badge variant="outline" className={`text-xs shrink-0 ${(ref?.status ?? '').toUpperCase() === 'COMPLIANT' ? 'text-green-400 border-green-800/50' : (ref?.status ?? '').toUpperCase() === 'PARTIAL' ? 'text-amber-400 border-amber-800/50' : 'text-red-400 border-red-800/50'}`}>{ref?.status ?? 'UNKNOWN'}</Badge>
                          <div>
                            <p className="font-medium">{ref?.framework ?? ''}</p>
                            <p className="text-muted-foreground">{ref?.requirement ?? ''}</p>
                            {ref?.detail && <p className="text-muted-foreground/70 italic">{ref.detail}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {Array.isArray(latestCompliance.violations) && latestCompliance.violations.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs tracking-wider uppercase text-destructive">Violations</p>
                      {latestCompliance.violations.map((v, i) => (
                        <p key={i} className="text-xs text-muted-foreground flex items-start gap-1.5"><FiAlertTriangle className="w-3 h-3 text-destructive shrink-0 mt-0.5" />{v}</p>
                      ))}
                    </div>
                  )}
                  {Array.isArray(latestCompliance.recommendations) && latestCompliance.recommendations.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs tracking-wider uppercase text-muted-foreground">Recommendations</p>
                      {latestCompliance.recommendations.map((r, i) => (
                        <p key={i} className="text-xs text-muted-foreground flex items-start gap-1.5"><FiChevronRight className="w-3 h-3 text-primary shrink-0 mt-0.5" />{r}</p>
                      ))}
                    </div>
                  )}
                </CollapsibleContent>
              </Collapsible>
            )}

            {/* Phase Advance */}
            {currentPhase < 5 && (
              <div className="p-3 border-t border-border">
                <Button
                  onClick={handleAdvancePhase}
                  disabled={advanceLoading}
                  variant="outline"
                  className="w-full text-xs tracking-widest uppercase border-primary/30 text-primary hover:bg-primary/10"
                  size="sm"
                >
                  {advanceLoading ? (
                    <span className="flex items-center gap-2"><FiRefreshCw className="w-3 h-3 animate-spin" /> Advancing...</span>
                  ) : (
                    <span className="flex items-center gap-2"><FiChevronRight className="w-3 h-3" /> Advance to Phase {currentPhase + 1}</span>
                  )}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── EVALUATION SCREEN ───────────────────────────────────────────────────────
function EvaluationScreen({
  phaseEvaluations,
  setPhaseEvaluations,
  config,
  decisions,
  complianceResults,
  chatMessages,
  sessionId,
  setActiveAgentId,
  sampleMode,
}: {
  phaseEvaluations: PhaseEvaluation[]
  setPhaseEvaluations: React.Dispatch<React.SetStateAction<PhaseEvaluation[]>>
  config: ExerciseConfig
  decisions: Decision[]
  complianceResults: ComplianceResult[]
  chatMessages: ChatMessage[]
  sessionId: string
  setActiveAgentId: (id: string | null) => void
  sampleMode: boolean
}) {
  const [selectedPhase, setSelectedPhase] = useState('1')
  const [evalLoading, setEvalLoading] = useState(false)
  const [evalError, setEvalError] = useState<string | null>(null)

  const displayEvals = sampleMode && phaseEvaluations.length === 0 ? [SAMPLE_EVALUATION] : phaseEvaluations

  const avgScores = {
    decision_quality: displayEvals.length > 0 ? Math.round(displayEvals.reduce((s, e) => s + (e?.decision_quality?.score ?? 0), 0) / displayEvals.length) : 0,
    response_timeliness: displayEvals.length > 0 ? Math.round(displayEvals.reduce((s, e) => s + (e?.response_timeliness?.score ?? 0), 0) / displayEvals.length) : 0,
    regulatory_compliance: displayEvals.length > 0 ? Math.round(displayEvals.reduce((s, e) => s + (e?.regulatory_compliance?.score ?? 0), 0) / displayEvals.length) : 0,
    risk_identification: displayEvals.length > 0 ? Math.round(displayEvals.reduce((s, e) => s + (e?.risk_identification?.score ?? 0), 0) / displayEvals.length) : 0,
  }

  const handleEvaluate = async () => {
    setEvalLoading(true)
    setEvalError(null)
    setActiveAgentId(AGENT_IDS.PERFORMANCE_EVALUATION)

    try {
      const phaseNum = parseInt(selectedPhase)
      const phaseDecisions = decisions.filter(d => d.phase === phaseNum)
      const phaseCompScores = phaseDecisions.map(d => d.complianceResult?.compliance_score).filter(Boolean)
      const chatSummary = chatMessages.slice(-10).map(m => `${m.sender}: ${(m.text ?? '').substring(0, 100)}`).join(' | ')

      const message = `Evaluate participant performance for Phase ${phaseNum} (${PHASE_NAMES[phaseNum - 1] ?? 'Unknown'}). Exercise: ${config.name}. Role: ${config.roles[0] ?? 'Participant'}. Decisions made: ${JSON.stringify(phaseDecisions.map(d => ({ action: d.action, rationale: d.rationale, risk: d.riskRating, confidence: d.confidence })))}. Chat transcript summary: ${chatSummary}. Compliance scores: ${JSON.stringify(phaseCompScores)}.`
      const result = await callAIAgent(message, AGENT_IDS.PERFORMANCE_EVALUATION, { session_id: sessionId })

      if (result.success) {
        const data = result?.response?.result ?? {}
        const evaluation: PhaseEvaluation = {
          phase_evaluated: typeof data?.phase_evaluated === 'number' ? data.phase_evaluated : phaseNum,
          phase_name: data?.phase_name ?? PHASE_NAMES[phaseNum - 1] ?? 'Unknown',
          overall_score: typeof data?.overall_score === 'number' ? data.overall_score : 0,
          decision_quality: {
            score: data?.decision_quality?.score ?? 0,
            justification: data?.decision_quality?.justification ?? '',
            key_decisions: Array.isArray(data?.decision_quality?.key_decisions) ? data.decision_quality.key_decisions : [],
          },
          response_timeliness: {
            score: data?.response_timeliness?.score ?? 0,
            justification: data?.response_timeliness?.justification ?? '',
            average_response_time: data?.response_timeliness?.average_response_time ?? 'N/A',
          },
          regulatory_compliance: {
            score: data?.regulatory_compliance?.score ?? 0,
            justification: data?.regulatory_compliance?.justification ?? '',
            frameworks_referenced: Array.isArray(data?.regulatory_compliance?.frameworks_referenced) ? data.regulatory_compliance.frameworks_referenced : [],
          },
          risk_identification: {
            score: data?.risk_identification?.score ?? 0,
            justification: data?.risk_identification?.justification ?? '',
            risks_detected: Array.isArray(data?.risk_identification?.risks_detected) ? data.risk_identification.risks_detected : [],
            risks_missed: Array.isArray(data?.risk_identification?.risks_missed) ? data.risk_identification.risks_missed : [],
          },
          critical_misses: Array.isArray(data?.critical_misses) ? data.critical_misses : [],
          improvement_recommendations: Array.isArray(data?.improvement_recommendations) ? data.improvement_recommendations : [],
        }
        setPhaseEvaluations(prev => {
          const existing = prev.findIndex(e => e.phase_evaluated === phaseNum)
          if (existing >= 0) {
            const updated = [...prev]
            updated[existing] = evaluation
            return updated
          }
          return [...prev, evaluation]
        })
      } else {
        setEvalError('Evaluation failed. Please try again.')
      }
    } catch {
      setEvalError('Error during evaluation.')
    } finally {
      setEvalLoading(false)
      setActiveAgentId(null)
    }
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-4xl mx-auto p-8 space-y-8">
        <div>
          <h2 className="text-2xl font-light tracking-[0.2em] uppercase">Performance Evaluation</h2>
          <p className="text-sm text-muted-foreground mt-1 tracking-wider">Phase-by-phase and cumulative performance analysis</p>
        </div>

        {/* Score Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="border-border bg-card">
            <CardContent className="p-6 flex flex-col items-center">
              <ScoreCircle score={avgScores.decision_quality} label="Decision Quality" icon={<FiTarget className="w-3 h-3" />} />
            </CardContent>
          </Card>
          <Card className="border-border bg-card">
            <CardContent className="p-6 flex flex-col items-center">
              <ScoreCircle score={avgScores.response_timeliness} label="Timeliness" icon={<FiClock className="w-3 h-3" />} />
            </CardContent>
          </Card>
          <Card className="border-border bg-card">
            <CardContent className="p-6 flex flex-col items-center">
              <ScoreCircle score={avgScores.regulatory_compliance} label="Compliance" icon={<FiShield className="w-3 h-3" />} />
            </CardContent>
          </Card>
          <Card className="border-border bg-card">
            <CardContent className="p-6 flex flex-col items-center">
              <ScoreCircle score={avgScores.risk_identification} label="Risk ID" icon={<FiTrendingUp className="w-3 h-3" />} />
            </CardContent>
          </Card>
        </div>

        {/* Performance Dimensions */}
        <Card className="border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground font-normal">Performance Dimensions</CardTitle>
          </CardHeader>
          <CardContent className="p-6 pt-0 space-y-4">
            {[
              { label: 'Decision Quality', score: avgScores.decision_quality, color: 'bg-amber-500' },
              { label: 'Response Timeliness', score: avgScores.response_timeliness, color: 'bg-blue-500' },
              { label: 'Regulatory Compliance', score: avgScores.regulatory_compliance, color: 'bg-green-500' },
              { label: 'Risk Identification', score: avgScores.risk_identification, color: 'bg-purple-500' },
            ].map((dim) => (
              <div key={dim.label} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="tracking-wider">{dim.label}</span>
                  <span className="font-mono text-muted-foreground">{dim.score}/100</span>
                </div>
                <div className="h-2 bg-secondary overflow-hidden">
                  <div className={`h-full ${dim.color} transition-all duration-1000`} style={{ width: `${dim.score}%` }} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Evaluate Phase */}
        <Card className="border-border bg-card">
          <CardContent className="p-6">
            <div className="flex items-end gap-4">
              <div className="flex-1 space-y-1.5">
                <Label className="text-xs tracking-widest uppercase text-muted-foreground">Evaluate Phase</Label>
                <Select value={selectedPhase} onValueChange={setSelectedPhase}>
                  <SelectTrigger className="bg-secondary/30 border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PHASE_NAMES.map((name, i) => (
                      <SelectItem key={i + 1} value={String(i + 1)}>Phase {i + 1}: {name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleEvaluate} disabled={evalLoading} className="bg-primary text-primary-foreground text-xs tracking-widest uppercase">
                {evalLoading ? <span className="flex items-center gap-2"><FiRefreshCw className="w-3 h-3 animate-spin" /> Evaluating...</span> : <span className="flex items-center gap-2"><FiBarChart2 className="w-3 h-3" /> Evaluate</span>}
              </Button>
            </div>
            {evalError && <p className="text-xs text-destructive mt-2">{evalError}</p>}
          </CardContent>
        </Card>

        {/* Phase-by-Phase Accordion */}
        {displayEvals.length > 0 && (
          <Card className="border-border bg-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground font-normal">Phase Evaluations</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <Accordion type="single" collapsible className="w-full">
                {displayEvals.map((ev, i) => (
                  <AccordionItem key={i} value={`phase-${ev?.phase_evaluated ?? i}`}>
                    <AccordionTrigger className="text-sm tracking-wider hover:no-underline">
                      <div className="flex items-center gap-3">
                        <span>Phase {ev?.phase_evaluated ?? '?'}: {ev?.phase_name ?? 'Unknown'}</span>
                        <Badge variant="outline" className="text-xs">{ev?.overall_score ?? 0}/100</Badge>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 bg-secondary/30 border border-border">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs tracking-wider uppercase text-muted-foreground">Decision Quality</span>
                            <span className="text-sm font-mono text-primary">{ev?.decision_quality?.score ?? 0}</span>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">{ev?.decision_quality?.justification ?? ''}</p>
                          {Array.isArray(ev?.decision_quality?.key_decisions) && ev.decision_quality.key_decisions.length > 0 && (
                            <div className="mt-2 space-y-0.5">
                              {ev.decision_quality.key_decisions.map((d, j) => (
                                <p key={j} className="text-xs text-foreground/70 flex items-start gap-1"><FiCheckCircle className="w-3 h-3 text-green-400 shrink-0 mt-0.5" />{d}</p>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="p-3 bg-secondary/30 border border-border">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs tracking-wider uppercase text-muted-foreground">Response Timeliness</span>
                            <span className="text-sm font-mono text-primary">{ev?.response_timeliness?.score ?? 0}</span>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">{ev?.response_timeliness?.justification ?? ''}</p>
                          <p className="text-xs text-foreground/60 mt-1">Avg: {ev?.response_timeliness?.average_response_time ?? 'N/A'}</p>
                        </div>
                        <div className="p-3 bg-secondary/30 border border-border">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs tracking-wider uppercase text-muted-foreground">Regulatory Compliance</span>
                            <span className="text-sm font-mono text-primary">{ev?.regulatory_compliance?.score ?? 0}</span>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">{ev?.regulatory_compliance?.justification ?? ''}</p>
                          {Array.isArray(ev?.regulatory_compliance?.frameworks_referenced) && ev.regulatory_compliance.frameworks_referenced.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {ev.regulatory_compliance.frameworks_referenced.map((f, j) => (
                                <Badge key={j} variant="outline" className="text-xs">{f}</Badge>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="p-3 bg-secondary/30 border border-border">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs tracking-wider uppercase text-muted-foreground">Risk Identification</span>
                            <span className="text-sm font-mono text-primary">{ev?.risk_identification?.score ?? 0}</span>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">{ev?.risk_identification?.justification ?? ''}</p>
                          {Array.isArray(ev?.risk_identification?.risks_detected) && ev.risk_identification.risks_detected.length > 0 && (
                            <div className="mt-2 space-y-0.5">
                              <p className="text-xs text-green-400">Detected:</p>
                              {ev.risk_identification.risks_detected.map((r, j) => (
                                <p key={j} className="text-xs text-muted-foreground ml-2">- {r}</p>
                              ))}
                            </div>
                          )}
                          {Array.isArray(ev?.risk_identification?.risks_missed) && ev.risk_identification.risks_missed.length > 0 && (
                            <div className="mt-1 space-y-0.5">
                              <p className="text-xs text-red-400">Missed:</p>
                              {ev.risk_identification.risks_missed.map((r, j) => (
                                <p key={j} className="text-xs text-muted-foreground ml-2">- {r}</p>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {Array.isArray(ev?.critical_misses) && ev.critical_misses.length > 0 && (
                        <div className="p-3 bg-red-950/20 border border-red-900/30">
                          <p className="text-xs tracking-wider uppercase text-red-400 mb-2">Critical Misses</p>
                          {ev.critical_misses.map((m, j) => (
                            <p key={j} className="text-xs text-muted-foreground flex items-start gap-1.5"><FiAlertTriangle className="w-3 h-3 text-red-400 shrink-0 mt-0.5" />{m}</p>
                          ))}
                        </div>
                      )}

                      {Array.isArray(ev?.improvement_recommendations) && ev.improvement_recommendations.length > 0 && (
                        <div className="p-3 bg-secondary/30 border border-border">
                          <p className="text-xs tracking-wider uppercase text-muted-foreground mb-2">Improvement Recommendations</p>
                          {ev.improvement_recommendations.map((r, j) => (
                            <p key={j} className="text-xs text-muted-foreground flex items-start gap-1.5"><FiChevronRight className="w-3 h-3 text-primary shrink-0 mt-0.5" />{r}</p>
                          ))}
                        </div>
                      )}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </CardContent>
          </Card>
        )}

        {displayEvals.length === 0 && (
          <div className="text-center py-12">
            <FiBarChart2 className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground tracking-wider">No evaluations yet</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Select a phase and click Evaluate to analyze performance</p>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── REPORTS SCREEN ──────────────────────────────────────────────────────────
function ReportsScreen({
  config,
  decisions,
  phaseEvaluations,
  sessionId,
  setActiveAgentId,
  sampleMode,
}: {
  config: ExerciseConfig
  decisions: Decision[]
  phaseEvaluations: PhaseEvaluation[]
  sessionId: string
  setActiveAgentId: (id: string | null) => void
  sampleMode: boolean
}) {
  const [reportData, setReportData] = useState<ReportData | null>(null)
  const [reportFiles, setReportFiles] = useState<Array<{ file_url: string; name: string; format_type: string }>>([])
  const [reportLoading, setReportLoading] = useState(false)
  const [reportError, setReportError] = useState<string | null>(null)

  const sampleReport: ReportData = {
    report_title: 'Project Firebreak - Exercise Debrief Report',
    exercise_name: config.name || 'Crisis Simulation Alpha',
    executive_summary: 'Participant demonstrated strong regulatory awareness and decisive initial crisis response across all five phases. Decision quality was consistently above average, with particular strength in governance escalation patterns. However, significant gaps were identified in cross-sector contagion analysis and secondary risk identification. The participant\'s response timeliness improved progressively, suggesting effective learning during the exercise. Regulatory compliance was a clear strength, with appropriate FINMA protocol adherence in 4 of 5 phases.',
    overall_score: 74,
    phase_scores: [
      { phase: 1, name: 'Alpine Bank Liquidity Crisis', overall: 72, decision_quality: 75, timeliness: 65, compliance: 80, risk_identification: 68 },
      { phase: 2, name: 'Contagion Spread', overall: 70, decision_quality: 72, timeliness: 68, compliance: 78, risk_identification: 62 },
      { phase: 3, name: 'Insurance Sector Exposure', overall: 75, decision_quality: 78, timeliness: 72, compliance: 82, risk_identification: 70 },
      { phase: 4, name: 'Market Panic', overall: 73, decision_quality: 70, timeliness: 75, compliance: 76, risk_identification: 71 },
      { phase: 5, name: 'Resolution & Recovery', overall: 80, decision_quality: 82, timeliness: 78, compliance: 85, risk_identification: 75 },
    ],
    decision_patterns: [
      { pattern: 'Conservative initial response', frequency: '3 of 5 phases', impact: 'MODERATE - delayed but measured approach reduced risk of overreaction' },
      { pattern: 'Strong governance escalation', frequency: '4 of 5 phases', impact: 'POSITIVE - consistent board and regulatory engagement' },
      { pattern: 'Delayed contagion assessment', frequency: '2 of 5 phases', impact: 'NEGATIVE - missed early warning signals of systemic spread' },
    ],
    critical_misses: ['Cross-sector contagion pathway from banking to insurance', 'Secondary market liquidity impact on derivative positions', 'Communication gap with SNB during Phase 4 market panic'],
    strengths: ['Regulatory framework knowledge and FINMA protocol adherence', 'Structured decision rationale and governance escalation', 'Progressive learning and adaptation across phases', 'Effective stakeholder communication under pressure'],
    improvement_areas: ['Contagion analysis and systemic risk mapping', 'Response speed under extreme time pressure', 'Cross-sector dependency identification', 'Proactive vs. reactive crisis management posture'],
    learning_recommendations: [
      { area: 'Risk Identification', recommendation: 'Complete the advanced contagion analysis module with focus on banking-insurance linkages', priority: 'HIGH' },
      { area: 'Response Timeliness', recommendation: 'Practice rapid decision-making exercises with 2-minute decision windows', priority: 'HIGH' },
      { area: 'Cross-sector Analysis', recommendation: 'Study Swiss financial system interconnection maps and stress test scenarios', priority: 'MEDIUM' },
      { area: 'Communication', recommendation: 'Review multi-stakeholder crisis communication frameworks including SNB coordination protocols', priority: 'MEDIUM' },
    ],
    benchmark_comparison: 'Performance at 74% aligns with intermediate-level participants. Top quartile performance (85%+) requires improvement in risk identification and response timeliness. The participant shows strong potential for advanced-level exercises with focused training in contagion analysis.',
  }

  const displayReport = sampleMode && !reportData ? sampleReport : reportData

  const handleGenerateReport = async () => {
    setReportLoading(true)
    setReportError(null)
    setActiveAgentId(AGENT_IDS.DEBRIEF_REPORT)

    try {
      const performanceData = phaseEvaluations.length > 0 ? {
        overall: Math.round(phaseEvaluations.reduce((s, e) => s + (e?.overall_score ?? 0), 0) / phaseEvaluations.length),
        phases: phaseEvaluations.length,
      } : { overall: 0, phases: 0 }

      const message = `Generate comprehensive debrief report for exercise "${config.name || 'Crisis Simulation'}". Participant role: ${config.roles[0] ?? 'Participant'}. Phase evaluations: ${JSON.stringify(phaseEvaluations.map(e => ({ phase: e?.phase_evaluated, name: e?.phase_name, score: e?.overall_score })))}. Overall performance: ${JSON.stringify(performanceData)}. Decisions timeline: ${JSON.stringify(decisions.map(d => ({ phase: d.phase, action: d.action, compliance: d.complianceResult?.compliance_score })))}. Generate a detailed PDF report with learning recommendations.`
      const result = await callAIAgent(message, AGENT_IDS.DEBRIEF_REPORT, { session_id: sessionId })

      if (result.success) {
        const data = result?.response?.result ?? {}
        const report: ReportData = {
          report_title: data?.report_title ?? 'Exercise Debrief Report',
          exercise_name: data?.exercise_name ?? config.name ?? '',
          executive_summary: data?.executive_summary ?? '',
          overall_score: typeof data?.overall_score === 'number' ? data.overall_score : 0,
          phase_scores: Array.isArray(data?.phase_scores) ? data.phase_scores : [],
          decision_patterns: Array.isArray(data?.decision_patterns) ? data.decision_patterns : [],
          critical_misses: Array.isArray(data?.critical_misses) ? data.critical_misses : [],
          strengths: Array.isArray(data?.strengths) ? data.strengths : [],
          improvement_areas: Array.isArray(data?.improvement_areas) ? data.improvement_areas : [],
          learning_recommendations: Array.isArray(data?.learning_recommendations) ? data.learning_recommendations : [],
          benchmark_comparison: data?.benchmark_comparison ?? '',
        }
        setReportData(report)

        const files = Array.isArray(result?.module_outputs?.artifact_files) ? result.module_outputs!.artifact_files : []
        if (files.length > 0) {
          setReportFiles(files.map(f => ({ file_url: f?.file_url ?? '', name: f?.name ?? 'Report', format_type: f?.format_type ?? 'pdf' })))
        }
      } else {
        setReportError('Report generation failed. Please try again.')
      }
    } catch {
      setReportError('Error generating report.')
    } finally {
      setReportLoading(false)
      setActiveAgentId(null)
    }
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-4xl mx-auto p-8 space-y-8">
        <div>
          <h2 className="text-2xl font-light tracking-[0.2em] uppercase">Debrief Reports</h2>
          <p className="text-sm text-muted-foreground mt-1 tracking-wider">Generate and download comprehensive post-exercise reports</p>
        </div>

        {/* Exercise Summary */}
        <Card className="border-border bg-card">
          <CardContent className="p-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <div>
                <p className="text-xs tracking-widest uppercase text-muted-foreground mb-1">Exercise</p>
                <p className="text-sm tracking-wider">{config.name || 'Not configured'}</p>
              </div>
              <div>
                <p className="text-xs tracking-widest uppercase text-muted-foreground mb-1">Role</p>
                <p className="text-sm tracking-wider">{config.roles[0] ?? 'None'}</p>
              </div>
              <div>
                <p className="text-xs tracking-widest uppercase text-muted-foreground mb-1">Decisions Made</p>
                <p className="text-sm tracking-wider">{decisions.length}</p>
              </div>
              <div>
                <p className="text-xs tracking-widest uppercase text-muted-foreground mb-1">Overall Score</p>
                <p className="text-lg font-light text-primary">{displayReport?.overall_score ?? '--'}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Generate Report Button */}
        <div className="flex items-center gap-4 flex-wrap">
          <Button
            onClick={handleGenerateReport}
            disabled={reportLoading}
            className="bg-primary text-primary-foreground text-xs tracking-widest uppercase px-8"
          >
            {reportLoading ? (
              <span className="flex items-center gap-2"><FiRefreshCw className="w-4 h-4 animate-spin" /> Generating Report...</span>
            ) : (
              <span className="flex items-center gap-2"><FiFileText className="w-4 h-4" /> Generate Report</span>
            )}
          </Button>

          {reportFiles.map((file, i) => (
            <a key={i} href={file.file_url} target="_blank" rel="noopener noreferrer" className="inline-flex">
              <Button variant="outline" className="text-xs tracking-widest uppercase border-primary/30 text-primary hover:bg-primary/10">
                <FiDownload className="w-3 h-3 mr-2" /> Download {(file.format_type ?? 'pdf').toUpperCase()}
              </Button>
            </a>
          ))}
        </div>

        {reportError && (
          <Alert variant="destructive">
            <FiAlertTriangle className="h-4 w-4" />
            <AlertDescription>{reportError}</AlertDescription>
          </Alert>
        )}

        {reportLoading && (
          <Card className="border-border bg-card">
            <CardContent className="p-6 space-y-4">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </CardContent>
          </Card>
        )}

        {/* Report Content */}
        {displayReport && !reportLoading && (
          <>
            {/* Executive Summary */}
            <Card className="border-border bg-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground font-normal">
                  {displayReport.report_title || 'Exercise Report'}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <h3 className="text-sm tracking-widest uppercase text-muted-foreground mb-3">Executive Summary</h3>
                <div className="text-sm leading-relaxed text-foreground/80">
                  {renderMarkdown(displayReport.executive_summary ?? '')}
                </div>
              </CardContent>
            </Card>

            {/* Phase Scores Table */}
            {Array.isArray(displayReport.phase_scores) && displayReport.phase_scores.length > 0 && (
              <Card className="border-border bg-card">
                <CardHeader className="pb-3">
                  <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground font-normal">Phase Scores</CardTitle>
                </CardHeader>
                <CardContent className="p-6 pt-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left py-2 text-xs tracking-widest uppercase text-muted-foreground font-normal">Phase</th>
                          <th className="text-center py-2 text-xs tracking-widest uppercase text-muted-foreground font-normal">Overall</th>
                          <th className="text-center py-2 text-xs tracking-widest uppercase text-muted-foreground font-normal">Decision</th>
                          <th className="text-center py-2 text-xs tracking-widest uppercase text-muted-foreground font-normal">Timeliness</th>
                          <th className="text-center py-2 text-xs tracking-widest uppercase text-muted-foreground font-normal">Compliance</th>
                          <th className="text-center py-2 text-xs tracking-widest uppercase text-muted-foreground font-normal">Risk ID</th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayReport.phase_scores.map((ps, i) => (
                          <tr key={i} className="border-b border-border/50">
                            <td className="py-2.5 text-sm">P{ps?.phase ?? i + 1}: {ps?.name ?? 'Unknown'}</td>
                            <td className="py-2.5 text-center font-mono text-primary">{ps?.overall ?? 0}</td>
                            <td className="py-2.5 text-center font-mono text-muted-foreground">{ps?.decision_quality ?? 0}</td>
                            <td className="py-2.5 text-center font-mono text-muted-foreground">{ps?.timeliness ?? 0}</td>
                            <td className="py-2.5 text-center font-mono text-muted-foreground">{ps?.compliance ?? 0}</td>
                            <td className="py-2.5 text-center font-mono text-muted-foreground">{ps?.risk_identification ?? 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Decision Patterns */}
            {Array.isArray(displayReport.decision_patterns) && displayReport.decision_patterns.length > 0 && (
              <Card className="border-border bg-card">
                <CardHeader className="pb-3">
                  <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground font-normal">Decision Patterns</CardTitle>
                </CardHeader>
                <CardContent className="p-6 pt-0 space-y-3">
                  {displayReport.decision_patterns.map((dp, i) => (
                    <div key={i} className="p-3 bg-secondary/30 border border-border">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium tracking-wider">{dp?.pattern ?? 'Unknown pattern'}</span>
                        <Badge variant="outline" className="text-xs">{dp?.frequency ?? ''}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{dp?.impact ?? ''}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Strengths & Improvements */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Array.isArray(displayReport.strengths) && displayReport.strengths.length > 0 && (
                <Card className="border-border bg-card">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground font-normal flex items-center gap-2"><FiCheckCircle className="w-3 h-3 text-green-400" /> Strengths</CardTitle>
                  </CardHeader>
                  <CardContent className="p-6 pt-0 space-y-2">
                    {displayReport.strengths.map((s, i) => (
                      <p key={i} className="text-xs text-foreground/80 flex items-start gap-1.5"><FiCheckCircle className="w-3 h-3 text-green-400 shrink-0 mt-0.5" />{s}</p>
                    ))}
                  </CardContent>
                </Card>
              )}

              {Array.isArray(displayReport.improvement_areas) && displayReport.improvement_areas.length > 0 && (
                <Card className="border-border bg-card">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground font-normal flex items-center gap-2"><FiTrendingUp className="w-3 h-3 text-amber-400" /> Improvement Areas</CardTitle>
                  </CardHeader>
                  <CardContent className="p-6 pt-0 space-y-2">
                    {displayReport.improvement_areas.map((area, i) => (
                      <p key={i} className="text-xs text-foreground/80 flex items-start gap-1.5"><FiChevronRight className="w-3 h-3 text-amber-400 shrink-0 mt-0.5" />{area}</p>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Critical Misses */}
            {Array.isArray(displayReport.critical_misses) && displayReport.critical_misses.length > 0 && (
              <Card className="border-border bg-card border-red-900/30">
                <CardHeader className="pb-3">
                  <CardTitle className="text-xs tracking-widest uppercase text-red-400 font-normal flex items-center gap-2"><FiAlertTriangle className="w-3 h-3" /> Critical Misses</CardTitle>
                </CardHeader>
                <CardContent className="p-6 pt-0 space-y-2">
                  {displayReport.critical_misses.map((m, i) => (
                    <p key={i} className="text-xs text-muted-foreground flex items-start gap-1.5"><FiX className="w-3 h-3 text-red-400 shrink-0 mt-0.5" />{m}</p>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Learning Recommendations */}
            {Array.isArray(displayReport.learning_recommendations) && displayReport.learning_recommendations.length > 0 && (
              <Card className="border-border bg-card">
                <CardHeader className="pb-3">
                  <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground font-normal">Learning Recommendations</CardTitle>
                </CardHeader>
                <CardContent className="p-6 pt-0 space-y-3">
                  {displayReport.learning_recommendations.map((lr, i) => (
                    <div key={i} className="p-3 bg-secondary/30 border border-border">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium tracking-wider">{lr?.area ?? 'General'}</span>
                        <Badge variant={(lr?.priority ?? '').toUpperCase() === 'HIGH' ? 'destructive' : 'outline'} className="text-xs">{lr?.priority ?? 'MEDIUM'}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">{lr?.recommendation ?? ''}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Benchmark */}
            {displayReport.benchmark_comparison && (
              <Card className="border-border bg-card">
                <CardHeader className="pb-3">
                  <CardTitle className="text-xs tracking-widest uppercase text-muted-foreground font-normal">Benchmark Comparison</CardTitle>
                </CardHeader>
                <CardContent className="p-6 pt-0">
                  <div className="text-sm leading-relaxed text-foreground/80">{renderMarkdown(displayReport.benchmark_comparison)}</div>
                </CardContent>
              </Card>
            )}
          </>
        )}

        {!displayReport && !reportLoading && (
          <div className="text-center py-16">
            <FiFileText className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
            <p className="text-sm text-muted-foreground tracking-wider">No report generated yet</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Click Generate Report to create a comprehensive debrief</p>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── MAIN PAGE ───────────────────────────────────────────────────────────────
export default function Page() {
  const [currentScreen, setCurrentScreen] = useState<ScreenType>('setup')
  const [sampleMode, setSampleMode] = useState(false)

  const [config, setConfig] = useState<ExerciseConfig>({
    name: '',
    roles: [],
    difficulty: 'Standard',
    phaseMinutes: 15,
    description: '',
    objectives: [],
  })

  const [isSimActive, setIsSimActive] = useState(false)
  const [currentPhase, setCurrentPhase] = useState(1)
  const [sessionId, setSessionId] = useState('')
  const [injects, setInjects] = useState<Inject[]>([])
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [decisions, setDecisions] = useState<Decision[]>([])
  const [complianceResults, setComplianceResults] = useState<ComplianceResult[]>([])
  const [timeRemaining, setTimeRemaining] = useState(0)

  const [phaseEvaluations, setPhaseEvaluations] = useState<PhaseEvaluation[]>([])

  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [launchLoading, setLaunchLoading] = useState(false)
  const [launchError, setLaunchError] = useState<string | null>(null)

  // Timer countdown
  useEffect(() => {
    if (!isSimActive || timeRemaining <= 0) return
    const interval = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev <= 1) {
          clearInterval(interval)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [isSimActive, timeRemaining])

  // Sample mode
  useEffect(() => {
    if (sampleMode) {
      setInjects(SAMPLE_INJECTS)
      setChatMessages(SAMPLE_CHAT)
      setDecisions(SAMPLE_DECISIONS)
      setIsSimActive(true)
      setCurrentPhase(1)
      setTimeRemaining(config.phaseMinutes * 60 || 900)
      setSessionId('sample-session-' + Date.now().toString())
    } else {
      if (sessionId.startsWith('sample-session-')) {
        setInjects([])
        setChatMessages([])
        setDecisions([])
        setIsSimActive(false)
        setCurrentPhase(1)
        setTimeRemaining(0)
        setSessionId('')
        setPhaseEvaluations([])
      }
    }
  }, [sampleMode]) // eslint-disable-line react-hooks/exhaustive-deps

  // Reset timer on phase change
  useEffect(() => {
    if (isSimActive && currentPhase > 0) {
      setTimeRemaining(config.phaseMinutes * 60)
    }
  }, [currentPhase, isSimActive]) // eslint-disable-line react-hooks/exhaustive-deps

  // Persist state
  useEffect(() => {
    if (!isSimActive) return
    try {
      localStorage.setItem('firebreak_state', JSON.stringify({
        config, isSimActive, currentPhase, sessionId,
        injects, decisions, complianceResults, phaseEvaluations,
      }))
    } catch { /* ignore */ }
  }, [config, isSimActive, currentPhase, sessionId, injects, decisions, complianceResults, phaseEvaluations])

  // Restore on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem('firebreak_state')
      if (stored) {
        const state = JSON.parse(stored)
        if (state?.isSimActive) {
          if (state.config) setConfig(state.config)
          setIsSimActive(true)
          setCurrentPhase(state.currentPhase ?? 1)
          setSessionId(state.sessionId ?? '')
          if (Array.isArray(state.injects)) setInjects(state.injects)
          if (Array.isArray(state.decisions)) setDecisions(state.decisions)
          if (Array.isArray(state.complianceResults)) setComplianceResults(state.complianceResults)
          if (Array.isArray(state.phaseEvaluations)) setPhaseEvaluations(state.phaseEvaluations)
          setTimeRemaining((state.config?.phaseMinutes ?? 15) * 60)
        }
      }
    } catch { /* ignore */ }
  }, [])

  const handleLaunchSimulation = async () => {
    if (!config.name.trim() || config.roles.length === 0) {
      setLaunchError('Please provide an exercise name and select at least one role.')
      return
    }
    setLaunchLoading(true)
    setLaunchError(null)
    setActiveAgentId(AGENT_IDS.SIMULATION_DIRECTOR)

    try {
      const message = `Launch crisis simulation exercise: "${config.name}". Configuration: Role: ${config.roles.join(', ')}. Difficulty: ${config.difficulty}. Phase timing: ${config.phaseMinutes} minutes per phase. Learning objectives: ${config.objectives.join(', ')}. Description: ${config.description}. Start with Phase 1: Alpine Bank Liquidity Crisis.`
      const result = await callAIAgent(message, AGENT_IDS.SIMULATION_DIRECTOR)

      if (result.success) {
        const data = result?.response?.result ?? {}
        const newSessionId = result?.session_id ?? generateId()
        setSessionId(newSessionId)
        setIsSimActive(true)
        setCurrentPhase(typeof data?.current_phase === 'number' ? data.current_phase : 1)
        setTimeRemaining(config.phaseMinutes * 60)

        const newInjects = Array.isArray(data?.injects) ? data.injects : []
        if (newInjects.length > 0) {
          setInjects(newInjects)
        }

        if (data?.narrative_summary || data?.participant_guidance) {
          const introMsg: ChatMessage = {
            id: generateId(),
            sender: 'agent',
            text: `**Phase ${data?.current_phase ?? 1}: ${data?.phase_name ?? PHASE_NAMES[0]}**\n\n${data?.narrative_summary ?? 'The simulation has begun.'}\n\n${data?.participant_guidance ? '**Guidance:** ' + data.participant_guidance : ''}`,
            timestamp: new Date().toLocaleTimeString('en-CH', { hour: '2-digit', minute: '2-digit' }) + ' CET',
            messageType: 'phase_start',
          }
          setChatMessages([introMsg])
        }

        try {
          const stored = localStorage.getItem('firebreak_exercises')
          const exercises = stored ? JSON.parse(stored) : []
          exercises.unshift({ name: config.name, date: new Date().toLocaleDateString(), status: 'ACTIVE' })
          localStorage.setItem('firebreak_exercises', JSON.stringify(exercises.slice(0, 10)))
        } catch { /* ignore */ }

        setCurrentScreen('simulation')
      } else {
        setLaunchError(result?.error ?? 'Failed to launch simulation. Please try again.')
      }
    } catch {
      setLaunchError('Network error. Please check your connection and try again.')
    } finally {
      setLaunchLoading(false)
      setActiveAgentId(null)
    }
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        <AppSidebar
          currentScreen={currentScreen}
          setCurrentScreen={setCurrentScreen}
          isSimActive={isSimActive}
          currentPhase={currentPhase}
          timeRemaining={timeRemaining}
          activeAgentId={activeAgentId}
        />

        <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
          {/* Top Bar */}
          <div className="border-b border-border px-6 py-3 flex items-center justify-between bg-card/30 shrink-0">
            <div className="flex items-center gap-3">
              {isSimActive && (
                <Badge variant="outline" className="text-xs tracking-widest border-green-800/50 text-green-400">LIVE</Badge>
              )}
              {activeAgentId && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <FiRefreshCw className="w-3 h-3 animate-spin text-primary" />
                  <span className="tracking-wider">Processing...</span>
                </div>
              )}
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="sample-toggle" className="text-xs tracking-widest uppercase text-muted-foreground cursor-pointer">Sample Data</Label>
              <Switch id="sample-toggle" checked={sampleMode} onCheckedChange={setSampleMode} />
            </div>
          </div>

          {currentScreen === 'setup' && (
            <SetupScreen
              config={config}
              setConfig={setConfig}
              onLaunch={handleLaunchSimulation}
              loading={launchLoading}
              error={launchError}
              sampleMode={sampleMode}
            />
          )}

          {currentScreen === 'simulation' && (
            <SimulationScreen
              config={config}
              currentPhase={currentPhase}
              setCurrentPhase={setCurrentPhase}
              injects={injects}
              setInjects={setInjects}
              chatMessages={chatMessages}
              setChatMessages={setChatMessages}
              decisions={decisions}
              setDecisions={setDecisions}
              complianceResults={complianceResults}
              setComplianceResults={setComplianceResults}
              sessionId={sessionId}
              setActiveAgentId={setActiveAgentId}
              timeRemaining={timeRemaining}
            />
          )}

          {currentScreen === 'evaluation' && (
            <EvaluationScreen
              phaseEvaluations={phaseEvaluations}
              setPhaseEvaluations={setPhaseEvaluations}
              config={config}
              decisions={decisions}
              complianceResults={complianceResults}
              chatMessages={chatMessages}
              sessionId={sessionId}
              setActiveAgentId={setActiveAgentId}
              sampleMode={sampleMode}
            />
          )}

          {currentScreen === 'reports' && (
            <ReportsScreen
              config={config}
              decisions={decisions}
              phaseEvaluations={phaseEvaluations}
              sessionId={sessionId}
              setActiveAgentId={setActiveAgentId}
              sampleMode={sampleMode}
            />
          )}
        </div>
      </div>
    </ErrorBoundary>
  )
}
