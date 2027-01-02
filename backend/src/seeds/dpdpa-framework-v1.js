/**
 * DPDPA 2023 & DPDP Rules 2025 — Compliance Framework v1.0 seed.
 *
 * Run: node backend/src/seeds/dpdpa-framework-v1.js
 *
 * Inserts the full framework (15 modules, ~70 controls, sub-questions)
 * into a running database via the app_user Sequelize instance.
 * Idempotent: skips if a framework with name + version already exists.
 */

import { sequelize } from '../models/index.js';
import Framework from '../models/Framework.js';
import FrameworkSection from '../models/FrameworkSection.js';
import FrameworkControl from '../models/FrameworkControl.js';
import ControlQuestion from '../models/ControlQuestion.js';

const FRAMEWORK = {
  name: 'DPDPA 2023 & DPDP Rules 2025',
  description: 'Comprehensive compliance framework covering the Digital Personal Data Protection Act 2023 and the Digital Personal Data Protection Rules 2025, including SDF-specific obligations, cross-border transfers, children\'s data, breach management, and AI/emerging tech modules.',
  type: 'regulatory',
  version: '1.0',
  status: 'published',
  isDefault: true,
};

const SECTIONS = [
  /* ── Module 1: DPO & Accountability ── */
  {
    title: 'DPO & Accountability',
    description: 'Data Protection Officer appointment, contact publication, grievance mechanisms, and board-level reporting obligations.',
    displayOrder: 1,
    isSdfOnly: false,
    controls: [
      {
        controlRef: 'M1-C01',
        title: 'DPO Appointment',
        description: 'Significant Data Fiduciaries must appoint a Data Protection Officer based in India. The DPO serves as the primary point of contact for the Board and data principals.',
        guidance: 'Appoint a senior officer with adequate knowledge of data protection law. Document the appointment, role responsibilities, and reporting line to the board.',
        legalReference: 's.10(2), Rule 11',
        isSdfOnly: true,
        responseType: 'simple_status',
        riskWeight: 9,
      },
      {
        controlRef: 'M1-C02',
        title: 'Contact Person Publication',
        description: 'Publish the contact details of the DPO or contact person on the organisation\'s website and in privacy notices. Data principals must be able to reach the designated contact easily.',
        guidance: 'Publish name, email, and phone on the privacy page. Update within 7 days of any change.',
        legalReference: 's.10(2)(b), Rule 11(2)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 8,
      },
      {
        controlRef: 'M1-C03',
        title: 'Grievance Mechanism',
        description: 'Establish and publish a grievance redressal mechanism enabling data principals to raise complaints about data processing activities. Acknowledge and resolve within prescribed timelines.',
        guidance: 'Set up a dedicated email/portal for complaints. Define SLAs for acknowledgment (48 hours) and resolution (30 days). Train staff on escalation procedures.',
        legalReference: 's.13, Rule 14',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 8,
      },
      {
        controlRef: 'M1-C04',
        title: 'Board Reporting',
        description: 'The DPO must report to the board of directors or equivalent governing body on data protection compliance status, incidents, and programme maturity at least annually.',
        guidance: 'Prepare quarterly compliance dashboards and annual board presentations covering breach statistics, audit findings, training completion, and risk posture.',
        legalReference: 's.10(2), Rule 12',
        isSdfOnly: true,
        responseType: 'simple_status',
        riskWeight: 7,
      },
    ],
  },

  /* ── Module 2: Scope & Applicability ── */
  {
    title: 'Scope & Applicability',
    description: 'Determining whether the organisation falls within the scope of DPDPA, offshore applicability, and role classification.',
    displayOrder: 2,
    isSdfOnly: false,
    controls: [
      {
        controlRef: 'M2-C01',
        title: 'Data Processing Scope Assessment',
        description: 'Assess whether the organisation processes digital personal data within India or processes data of Indian data principals outside India in connection with offering goods/services.',
        guidance: 'Document all processing activities and map them against territorial scope criteria. Review annually and when entering new markets or launching new products.',
        legalReference: 's.3, s.4',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
      {
        controlRef: 'M2-C02',
        title: 'Offshore Processing Check',
        description: 'Determine if any personal data processing occurs outside India and whether such processing falls under the extra-territorial provisions of the Act.',
        guidance: 'Audit vendor and cloud infrastructure locations. Map all data flows crossing Indian borders. Document legal basis for each offshore transfer.',
        legalReference: 's.3(b)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 6,
      },
      {
        controlRef: 'M2-C03',
        title: 'Role Classification — Fiduciary vs Processor',
        description: 'Classify the organisation\'s role for each processing activity as Data Fiduciary, Significant Data Fiduciary, or Data Processor. Misclassification leads to incorrect compliance obligations.',
        guidance: 'For each processing activity, determine who decides purpose and means. Document role classification in the processing register. Review when relationships change.',
        legalReference: 's.2(i), s.2(j), s.10',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
    ],
  },

  /* ── Module 3: Notice & Consent ── */
  {
    title: 'Notice & Consent',
    description: 'Consent notice requirements, valid consent mechanisms, withdrawal, record-keeping, language compliance, and legacy data notices.',
    displayOrder: 3,
    isSdfOnly: false,
    controls: [
      {
        controlRef: 'M3-C01',
        title: 'Consent Notice s.5(1)/Rule 3',
        description: 'Before or at the time of collecting personal data, provide a clear notice specifying the personal data being collected and the purpose of processing, in the language specified.',
        guidance: 'Draft notices in plain language. Include itemised list of data categories, specific purposes, and link to full privacy policy. Use layered notice approach for complex processing.',
        legalReference: 's.5(1), Rule 3',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 9,
      },
      {
        controlRef: 'M3-C02',
        title: 'Valid Consent Mechanism s.6',
        description: 'Implement a mechanism to obtain free, specific, informed, unconditional, and unambiguous consent with a clear affirmative action. Consent must not be bundled with other terms or obtained through pre-ticked checkboxes.',
        guidance: 'Implement granular consent collection per purpose. Use clear affirmative opt-in (no pre-ticked boxes). Store proof of consent with timestamp, version, and scope. Support consent granularity by purpose.',
        legalReference: 's.6(1)-(3), Rule 4',
        isSdfOnly: false,
        responseType: 'detailed_questionnaire',
        riskWeight: 10,
        questions: [
          { questionText: 'Is consent collected separately for each distinct processing purpose?', fieldType: 'yes_no', isRequired: true },
          { questionText: 'Are pre-ticked checkboxes or bundled consent mechanisms used anywhere?', fieldType: 'yes_no', isRequired: true },
          { questionText: 'Describe the affirmative action required from the data principal to grant consent.', fieldType: 'text', isRequired: true },
          { questionText: 'What system stores the consent records (platform name and version)?', fieldType: 'text', isRequired: false },
          { questionText: 'Upload a screenshot or PDF of the current consent collection interface.', fieldType: 'file_upload', isRequired: false },
        ],
      },
      {
        controlRef: 'M3-C03',
        title: 'Withdrawal Mechanism s.6(4)',
        description: 'Provide data principals with a mechanism to withdraw consent that is as easy to use as the mechanism for granting consent. Processing must cease upon withdrawal.',
        guidance: 'Add a withdrawal option in the user account settings. Process withdrawal within 7 days. Notify downstream processors. Document cessation of processing.',
        legalReference: 's.6(4)-(6)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 9,
      },
      {
        controlRef: 'M3-C04',
        title: 'Consent Records s.6(10)',
        description: 'Maintain records of consent obtained from each data principal, including the scope, purpose, timestamp, and version of the notice presented at the time of consent.',
        guidance: 'Implement a consent management platform or module. Store consent proof with: data principal ID, timestamp, notice version, purposes consented to, and channel of consent.',
        legalReference: 's.6(10), Rule 4(3)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 8,
      },
      {
        controlRef: 'M3-C05',
        title: 'Language Compliance s.5(3)',
        description: 'Consent notices and related communications must be available in English and all languages listed in the Eighth Schedule to the Constitution, as prescribed by the Rules.',
        guidance: 'Identify languages of your user base. Translate consent notices into all applicable Eighth Schedule languages. Use professional translation services and validate with native speakers.',
        legalReference: 's.5(3), Rule 3(3)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 6,
      },
      {
        controlRef: 'M3-C06',
        title: 'Legacy Data Notice s.5(2)',
        description: 'For personal data collected before the commencement of the Act, provide a notice as soon as reasonably practicable informing data principals about the processing and their rights.',
        guidance: 'Identify all pre-Act data sets. Send retrospective notices via email or in-app notification. Track delivery and acknowledgment. Set a deadline per the transition timeline.',
        legalReference: 's.5(2), Rule 3(2)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
    ],
  },

  /* ── Module 4: Legitimate Uses & Exemptions ── */
  {
    title: 'Legitimate Uses & Exemptions',
    description: 'Documenting legal bases for processing without consent under s.7 legitimate uses and s.17 exemptions.',
    displayOrder: 4,
    isSdfOnly: false,
    controls: [
      {
        controlRef: 'M4-C01',
        title: 'Legal Basis Register',
        description: 'Maintain a register mapping each processing activity to its legal basis — consent under s.6, legitimate use under s.7, or exemption under s.17. The register must be kept current.',
        guidance: 'Create a spreadsheet or database linking each processing purpose to its legal basis with justification notes. Review quarterly and upon launching new processing activities.',
        legalReference: 's.6, s.7, s.17',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 8,
      },
      {
        controlRef: 'M4-C02',
        title: 's.7 Ground Documentation',
        description: 'For each processing activity relying on a s.7 legitimate use (specified purpose, voluntary provision, employment, etc.), document the specific ground and justification.',
        guidance: 'For each s.7 ground claimed, prepare a written assessment explaining why the processing qualifies. Include the specific sub-section, factual basis, and proportionality analysis.',
        legalReference: 's.7(a)-(i)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
      {
        controlRef: 'M4-C03',
        title: 's.17 Exemption Documentation',
        description: 'For processing relying on s.17 exemptions (state security, legal proceedings, research, etc.), document the exemption ground and implement safeguards as required.',
        guidance: 'Maintain a separate register for exemption-based processing. Document the specific exemption, its factual basis, and any conditions/safeguards applied. Review annually.',
        legalReference: 's.17',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 6,
      },
    ],
  },

  /* ── Module 5: Data Discovery & Mapping ── */
  {
    title: 'Data Discovery & Mapping',
    description: 'Building and maintaining a comprehensive inventory of personal data processing activities, data flows, and role allocations.',
    displayOrder: 5,
    isSdfOnly: false,
    controls: [
      {
        controlRef: 'M5-C01',
        title: 'Processing Inventory',
        description: 'Maintain a comprehensive record of all personal data processing activities including categories of data, purposes, legal basis, retention periods, and recipients.',
        guidance: 'Conduct data discovery workshops with each business unit. Use automated scanning tools where possible. Update inventory when processes change or new data categories are introduced.',
        legalReference: 's.8(1)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 8,
      },
      {
        controlRef: 'M5-C02',
        title: 'Data Flow Maps',
        description: 'Create visual data flow diagrams showing how personal data moves between systems, departments, processors, and jurisdictions. Identify all ingress and egress points.',
        guidance: 'Map data flows for each major processing activity. Include internal systems, cloud services, third-party processors, and cross-border transfers. Update upon system changes.',
        legalReference: 's.8',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
      {
        controlRef: 'M5-C03',
        title: 'Role Allocation Register',
        description: 'Document which entity acts as Data Fiduciary and which as Data Processor for each processing activity, especially in complex joint or multi-party arrangements.',
        guidance: 'For each vendor and partner relationship, explicitly document role allocation in contracts and the internal register. Review during contract renewal.',
        legalReference: 's.2(i), s.2(j)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 6,
      },
      {
        controlRef: 'M5-C04',
        title: 'Legacy Data Classification',
        description: 'Identify and classify personal data collected before the Act\'s commencement. Determine which legacy data sets require retrospective consent notices or deletion.',
        guidance: 'Audit data stores for pre-Act data. Classify by sensitivity, purpose, and whether ongoing processing is needed. Plan retrospective notice or deletion campaigns.',
        legalReference: 's.5(2)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
    ],
  },

  /* ── Module 6: Accuracy, Retention & Erasure ── */
  {
    title: 'Accuracy, Retention & Erasure',
    description: 'Procedures for maintaining data accuracy, defining retention schedules, implementing erasure, and complying with deemed expiry rules.',
    displayOrder: 6,
    isSdfOnly: false,
    controls: [
      {
        controlRef: 'M6-C01',
        title: 'Accuracy Procedures s.8(3)',
        description: 'Implement procedures to ensure personal data is complete, accurate, and consistent, especially when it is used for decisions affecting the data principal or shared with others.',
        guidance: 'Implement data validation at ingestion points. Provide self-service correction portals. Run periodic data quality audits. Flag stale records for review.',
        legalReference: 's.8(3)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
      {
        controlRef: 'M6-C02',
        title: 'Retention Schedule',
        description: 'Define and enforce retention periods for each category of personal data. Data must not be retained beyond the period necessary for the purpose of processing.',
        guidance: 'Create a retention schedule per data category aligned with legal requirements and business needs. Implement automated deletion or archival jobs. Review annually.',
        legalReference: 's.8(7), Rule 8',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 8,
      },
      {
        controlRef: 'M6-C03',
        title: 'Erasure Procedures s.8(7)',
        description: 'Implement procedures to erase personal data when the purpose is fulfilled, consent is withdrawn, or the retention period expires. Erasure must cover all copies including backups.',
        guidance: 'Build automated erasure pipelines triggered by consent withdrawal, purpose fulfilment, or retention expiry. Verify erasure across primary stores, backups, and processor systems. Maintain erasure certificates.',
        legalReference: 's.8(7), Rule 8',
        isSdfOnly: false,
        responseType: 'detailed_questionnaire',
        riskWeight: 9,
        questions: [
          { questionText: 'Are automated erasure jobs configured for each data category when retention expires?', fieldType: 'yes_no', isRequired: true },
          { questionText: 'How are backup copies handled during erasure (describe the process)?', fieldType: 'text', isRequired: true },
          { questionText: 'What is the maximum time between an erasure trigger and complete deletion across all systems?', fieldType: 'text', isRequired: true },
          { questionText: 'Are erasure certificates or logs generated for audit purposes?', fieldType: 'yes_no', isRequired: true },
        ],
      },
      {
        controlRef: 'M6-C04',
        title: 'Deemed Expiry Compliance Rule 8',
        description: 'Where Rule 8 prescribes deemed expiry periods for specific categories of data, ensure processing ceases and data is erased by the prescribed deadline.',
        guidance: 'Monitor Rule 8 schedules for deemed expiry dates. Implement countdown alerts. Erase before the deadline and document compliance.',
        legalReference: 'Rule 8',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
      {
        controlRef: 'M6-C05',
        title: 'Erasure Logs',
        description: 'Maintain tamper-evident logs of all data erasure actions performed, including the data category, trigger, timestamp, systems affected, and responsible person.',
        guidance: 'Log every erasure event in an append-only audit log. Include metadata: who initiated, what was deleted, from which systems, and verification status.',
        legalReference: 's.8(7)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 6,
      },
    ],
  },

  /* ── Module 7: Children's Data ── */
  {
    title: "Children's Data",
    description: 'Age assurance, verifiable parental consent, tracking/advertising prohibitions, and Fourth Schedule exemptions for children\'s data.',
    displayOrder: 7,
    isSdfOnly: false,
    controls: [
      {
        controlRef: 'M7-C01',
        title: 'Age Assurance Mechanism',
        description: 'Implement a reliable mechanism to identify whether a data principal is a child (under 18) before processing their personal data. The mechanism must be appropriate to the risk.',
        guidance: 'Implement age gates at registration. Consider age estimation technology for higher-risk services. Document the mechanism chosen, its reliability, and any false-positive handling.',
        legalReference: 's.9(1), Rule 10',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 9,
      },
      {
        controlRef: 'M7-C02',
        title: 'Verifiable Parental Consent Rule 10',
        description: 'Obtain verifiable consent from the parent or lawful guardian before processing a child\'s personal data. The verification method must be robust and auditable.',
        guidance: 'Implement parental consent workflows: email verification, government ID check, or digital signature. Store proof of parental identity and consent. Re-verify periodically.',
        legalReference: 's.9(1), Rule 10',
        isSdfOnly: false,
        responseType: 'detailed_questionnaire',
        riskWeight: 10,
        questions: [
          { questionText: 'What method is used to verify parental identity?', fieldType: 'multi_choice', isRequired: true, options: ['Government ID verification', 'Email with knowledge-based authentication', 'Digital signature', 'Video verification', 'Other'] },
          { questionText: 'Is proof of parental consent stored with timestamp and verification method?', fieldType: 'yes_no', isRequired: true },
          { questionText: 'How frequently is parental consent re-verified?', fieldType: 'text', isRequired: false },
          { questionText: 'Upload the parental consent workflow documentation.', fieldType: 'file_upload', isRequired: false },
        ],
      },
      {
        controlRef: 'M7-C03',
        title: 'Tracking/Ad Prohibition s.9(3)',
        description: 'Do not track, behaviourally monitor, or target advertising at children. This prohibition is absolute and cannot be consented away by parents.',
        guidance: 'Audit all analytics and ad SDKs for child-facing surfaces. Disable behavioural tracking, personalised ads, and profiling for accounts identified as children. Test enforcement quarterly.',
        legalReference: 's.9(3)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 10,
      },
      {
        controlRef: 'M7-C04',
        title: 'Fourth Schedule Exemption Documentation',
        description: 'If relying on Fourth Schedule exemptions that relax certain children\'s data requirements for specific classes of fiduciaries, document the exemption ground and conditions.',
        guidance: 'Verify the organisation qualifies under the Fourth Schedule. Document the specific exemption, any conditions, and ongoing compliance measures.',
        legalReference: 's.9(4), Fourth Schedule',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 6,
      },
    ],
  },

  /* ── Module 8: Data Principal Rights ── */
  {
    title: 'Data Principal Rights',
    description: 'Workflows and SLAs for access requests, correction/erasure, grievance redressal, nomination, and response-time compliance.',
    displayOrder: 8,
    isSdfOnly: false,
    controls: [
      {
        controlRef: 'M8-C01',
        title: 'Access Request Workflow s.11',
        description: 'Implement a workflow to receive, verify, and fulfil data access requests from data principals. Provide a summary of personal data being processed and the processing activities.',
        guidance: 'Build a self-service portal or form for access requests. Verify identity before disclosure. Provide data in a structured, commonly used format within the prescribed timeline.',
        legalReference: 's.11, Rule 14',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 8,
      },
      {
        controlRef: 'M8-C02',
        title: 'Correction/Erasure Workflow s.12',
        description: 'Implement a workflow for data principals to request correction of inaccurate data, completion of incomplete data, updating of outdated data, or erasure of data no longer necessary.',
        guidance: 'Provide correction and erasure request forms. Verify identity and the request scope. Propagate corrections to downstream recipients. Confirm completion to the data principal.',
        legalReference: 's.12',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 8,
      },
      {
        controlRef: 'M8-C03',
        title: 'Grievance Redressal s.13 / Rule 14',
        description: 'Operate a grievance redressal mechanism with published timelines. Acknowledge receipt promptly and resolve within the prescribed period. Escalation to the Board is a data principal right.',
        guidance: 'Publish the grievance process on the website. Acknowledge within 48 hours, resolve within prescribed timelines. Maintain case records. Inform principals of their right to approach the Board.',
        legalReference: 's.13, Rule 14',
        isSdfOnly: false,
        responseType: 'detailed_questionnaire',
        riskWeight: 9,
        questions: [
          { questionText: 'What is the acknowledgment SLA for grievance complaints (in hours)?', fieldType: 'number', isRequired: true },
          { questionText: 'What is the resolution SLA for grievance complaints (in days)?', fieldType: 'number', isRequired: true },
          { questionText: 'Is the escalation path to the Data Protection Board communicated to complainants?', fieldType: 'yes_no', isRequired: true },
          { questionText: 'How are grievance records stored and for how long?', fieldType: 'text', isRequired: true },
          { questionText: 'Upload the published grievance redressal policy.', fieldType: 'file_upload', isRequired: false },
        ],
      },
      {
        controlRef: 'M8-C04',
        title: 'Nomination Mechanism s.14',
        description: 'Enable data principals to nominate another individual to exercise their rights in the event of death or incapacity. The nomination process must be accessible and recorded.',
        guidance: 'Add nomination functionality to user accounts. Store nominee details securely. Implement verification procedures for nominees exercising rights. Inform principals of this right.',
        legalReference: 's.14',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 5,
      },
      {
        controlRef: 'M8-C05',
        title: 'Response Time SLA',
        description: 'Define and monitor service level agreements for responding to all data principal rights requests. Track compliance rates and escalate breaches internally.',
        guidance: 'Set SLAs per request type aligned with Rules. Implement ticketing with auto-escalation on approaching deadlines. Report SLA compliance monthly.',
        legalReference: 'Rule 14',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
    ],
  },

  /* ── Module 9: Security Safeguards ── */
  {
    title: 'Security Safeguards',
    description: 'Technical and organisational security measures including encryption, access controls, logging, business continuity, and processor security contracts.',
    displayOrder: 9,
    isSdfOnly: false,
    controls: [
      {
        controlRef: 'M9-C01',
        title: 'Encryption/Masking Rule 6(1)(a)',
        description: 'Implement encryption of personal data at rest and in transit, and masking/pseudonymisation where appropriate. Use industry-standard algorithms and key management practices.',
        guidance: 'Enforce TLS 1.2+ for transit, AES-256 for rest. Implement field-level encryption for sensitive fields. Manage keys via HSM or KMS. Mask PII in non-production environments.',
        legalReference: 'Rule 6(1)(a)',
        isSdfOnly: false,
        responseType: 'detailed_questionnaire',
        riskWeight: 10,
        questions: [
          { questionText: 'What encryption standard is used for data at rest?', fieldType: 'multi_choice', isRequired: true, options: ['AES-256', 'AES-128', 'RSA-2048+', 'Other'] },
          { questionText: 'What TLS version is enforced for data in transit?', fieldType: 'multi_choice', isRequired: true, options: ['TLS 1.3', 'TLS 1.2', 'TLS 1.1 or lower'] },
          { questionText: 'How are encryption keys managed (HSM, cloud KMS, software-based)?', fieldType: 'text', isRequired: true },
          { questionText: 'Is PII masked or pseudonymised in non-production environments?', fieldType: 'yes_no', isRequired: true },
        ],
      },
      {
        controlRef: 'M9-C02',
        title: 'Access Controls Rule 6(1)(b)',
        description: 'Implement role-based access controls ensuring that personal data is accessible only to authorised personnel on a need-to-know basis. Enforce least-privilege and segregation of duties.',
        guidance: 'Implement RBAC with least-privilege. Conduct quarterly access reviews. Enforce MFA for privileged access. Revoke access upon role change or termination within 24 hours.',
        legalReference: 'Rule 6(1)(b)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 9,
      },
      {
        controlRef: 'M9-C03',
        title: 'Logging & Monitoring Rule 6(1)(c)',
        description: 'Maintain comprehensive logs of access to and processing of personal data. Implement monitoring and alerting for anomalous access patterns or potential breaches.',
        guidance: 'Log all access to personal data stores with user ID, timestamp, action, and data accessed. Ship logs to a SIEM. Set up alerts for bulk exports, after-hours access, and privilege escalation.',
        legalReference: 'Rule 6(1)(c)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 8,
      },
      {
        controlRef: 'M9-C04',
        title: 'Business Continuity Rule 6(1)(d)',
        description: 'Implement business continuity and disaster recovery plans that ensure the availability and resilience of personal data processing systems.',
        guidance: 'Define RPO and RTO for personal data systems. Implement automated backups with tested restoration. Conduct annual DR drills. Document lessons learned.',
        legalReference: 'Rule 6(1)(d)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
      {
        controlRef: 'M9-C05',
        title: 'Log Retention Rule 6(1)(e)',
        description: 'Retain security and access logs for the period prescribed by the Rules. Ensure logs are tamper-evident and available for audit and investigation purposes.',
        guidance: 'Retain access and security logs for at least the prescribed period. Store in immutable/WORM storage. Implement log integrity checks. Define retention policies per log type.',
        legalReference: 'Rule 6(1)(e)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
      {
        controlRef: 'M9-C06',
        title: 'Processor Security Contracts Rule 6(1)(f)',
        description: 'Ensure all data processor agreements include security obligations at least equivalent to those of the Data Fiduciary. Monitor processor compliance with security requirements.',
        guidance: 'Include specific security clauses in all DPA/contracts. Require SOC 2 or ISO 27001 from processors. Conduct periodic assessments. Maintain a register of processor security certifications.',
        legalReference: 'Rule 6(1)(f), s.8(2)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 8,
      },
    ],
  },

  /* ── Module 10: Breach Management ── */
  {
    title: 'Breach Management',
    description: 'Breach detection, Board and data principal notifications, CERT-In reporting, incident response planning, and tabletop exercises.',
    displayOrder: 10,
    isSdfOnly: false,
    controls: [
      {
        controlRef: 'M10-C01',
        title: 'Breach Detection Capability',
        description: 'Implement technical and procedural capabilities to detect personal data breaches promptly. Detection should cover both internal and external threat vectors.',
        guidance: 'Deploy IDS/IPS, DLP, and SIEM with personal data-specific rules. Implement anomaly detection on data access patterns. Conduct regular penetration testing.',
        legalReference: 's.8(5)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 9,
      },
      {
        controlRef: 'M10-C02',
        title: 'Board Notification Process Rule 7',
        description: 'Establish a process to notify the Data Protection Board of India of personal data breaches in the prescribed form, manner, and timeframe as specified in Rule 7.',
        guidance: 'Prepare breach notification templates per Rule 7 format. Define internal escalation matrix with clear roles. Pre-register with the Board\'s notification portal. Test the process semi-annually.',
        legalReference: 's.8(6), Rule 7',
        isSdfOnly: false,
        responseType: 'detailed_questionnaire',
        riskWeight: 10,
        questions: [
          { questionText: 'Is a breach notification template prepared per Rule 7 format?', fieldType: 'yes_no', isRequired: true },
          { questionText: 'What is the target time for Board notification after breach confirmation (in hours)?', fieldType: 'number', isRequired: true },
          { questionText: 'Who is the designated breach notification officer?', fieldType: 'text', isRequired: true },
          { questionText: 'Has the Board notification process been tested in the last 12 months?', fieldType: 'yes_no', isRequired: true },
          { questionText: 'Upload the breach notification procedure document.', fieldType: 'file_upload', isRequired: false },
        ],
      },
      {
        controlRef: 'M10-C03',
        title: 'Data Principal Notification Process',
        description: 'Establish a process to notify affected data principals of personal data breaches in the prescribed manner, including the nature of the breach and recommended protective actions.',
        guidance: 'Draft data principal notification templates. Define channels (email, SMS, in-app). Include breach description, data affected, steps taken, and recommended actions. Test delivery capability.',
        legalReference: 's.8(6), Rule 7',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 9,
      },
      {
        controlRef: 'M10-C04',
        title: 'CERT-In 6-Hour Reporting',
        description: 'Report cyber security incidents including personal data breaches to CERT-In within 6 hours of noticing the incident, as required by CERT-In directions.',
        guidance: 'Integrate CERT-In reporting into the breach response playbook. Prepare incident reporting templates. Ensure 24/7 availability of reporting personnel. Test reporting workflow.',
        legalReference: 'CERT-In Direction 2022, s.8(6)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 8,
      },
      {
        controlRef: 'M10-C05',
        title: 'Incident Response Plan',
        description: 'Maintain a documented incident response plan covering personal data breaches, with defined roles, escalation paths, containment procedures, and post-incident review processes.',
        guidance: 'Document a detailed IRP with phases: preparation, identification, containment, eradication, recovery, lessons learned. Assign roles per RACI. Review and update annually.',
        legalReference: 's.8(5)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 8,
      },
      {
        controlRef: 'M10-C06',
        title: 'Tabletop Exercises',
        description: 'Conduct regular tabletop or simulation exercises to test the breach response plan, notification processes, and coordination between stakeholders.',
        guidance: 'Run tabletop exercises at least annually. Include cross-functional teams (IT, legal, comms, DPO). Simulate realistic scenarios. Document outcomes and improvement actions.',
        legalReference: 'Best Practice',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 6,
      },
    ],
  },

  /* ── Module 11: SDF Obligations ── */
  {
    title: 'SDF Obligations',
    description: 'Additional obligations for Significant Data Fiduciaries including DPIA, independent audit, algorithmic due diligence, data localisation, and annual compliance.',
    displayOrder: 11,
    isSdfOnly: true,
    controls: [
      {
        controlRef: 'M11-C01',
        title: 'DPIA Process Rule 13(1)',
        description: 'Conduct Data Protection Impact Assessments before undertaking any processing that is likely to result in significant harm to data principals. Document risks and mitigation measures.',
        guidance: 'Define DPIA triggers (new processing, high-risk, large-scale). Use a standardised DPIA template. Involve the DPO in all assessments. Submit to the Board if required. Review DPIAs annually.',
        legalReference: 's.10(2), Rule 13(1)',
        isSdfOnly: true,
        responseType: 'detailed_questionnaire',
        riskWeight: 10,
        questions: [
          { questionText: 'What criteria trigger a mandatory DPIA?', fieldType: 'text', isRequired: true },
          { questionText: 'How many DPIAs have been conducted in the last 12 months?', fieldType: 'number', isRequired: true },
          { questionText: 'Is the DPO involved in reviewing all DPIAs?', fieldType: 'yes_no', isRequired: true },
          { questionText: 'Are DPIA results reported to the Board when required?', fieldType: 'yes_no', isRequired: true },
          { questionText: 'Upload the DPIA template or a recent completed DPIA (redacted).', fieldType: 'file_upload', isRequired: false },
        ],
      },
      {
        controlRef: 'M11-C02',
        title: 'Independent Audit',
        description: 'Engage an independent data auditor registered with the Board to conduct periodic audits of data protection practices and compliance with the Act and Rules.',
        guidance: 'Select a Board-registered auditor. Scope the audit to cover all obligations. Remediate findings within agreed timelines. Submit audit reports to the Board as required.',
        legalReference: 's.10(2), Rule 13(2)',
        isSdfOnly: true,
        responseType: 'simple_status',
        riskWeight: 9,
      },
      {
        controlRef: 'M11-C03',
        title: 'Algorithmic Due Diligence Rule 13(3)',
        description: 'Assess the risks to data principal rights arising from algorithmic processing, including profiling, automated decision-making, and AI-driven processing.',
        guidance: 'Inventory all algorithmic processing of personal data. Assess fairness, transparency, and accuracy risks. Implement human oversight for high-impact decisions. Document due diligence outcomes.',
        legalReference: 'Rule 13(3)',
        isSdfOnly: true,
        responseType: 'simple_status',
        riskWeight: 8,
      },
      {
        controlRef: 'M11-C04',
        title: 'Data Localisation Rule 13(4)',
        description: 'Where prescribed, store and process specified categories of personal data within the territory of India. Implement technical controls to prevent unauthorised cross-border transfers.',
        guidance: 'Identify data categories subject to localisation. Configure cloud infrastructure to restrict storage to Indian regions. Implement network controls to prevent cross-border data flows.',
        legalReference: 'Rule 13(4)',
        isSdfOnly: true,
        responseType: 'simple_status',
        riskWeight: 9,
      },
      {
        controlRef: 'M11-C05',
        title: 'Annual Compliance Cycle',
        description: 'Operate an annual compliance cycle encompassing DPIA reviews, audits, board reporting, policy updates, training refreshes, and programme maturity assessments.',
        guidance: 'Define an annual compliance calendar with quarterly milestones. Track completion of each obligation. Report progress to the board quarterly and to the Board annually.',
        legalReference: 's.10(2), Rule 12-13',
        isSdfOnly: true,
        responseType: 'simple_status',
        riskWeight: 8,
      },
    ],
  },

  /* ── Module 12: Processors & Cross-Border ── */
  {
    title: 'Processors & Cross-Border',
    description: 'Data processor contract compliance, vendor management, sub-processor oversight, and cross-border transfer checks.',
    displayOrder: 12,
    isSdfOnly: false,
    controls: [
      {
        controlRef: 'M12-C01',
        title: 'Processor Contract Compliance s.8(2)',
        description: 'Ensure all data processor agreements contain the mandatory provisions including processing only on documented instructions, security obligations, and sub-processing restrictions.',
        guidance: 'Audit all existing processor contracts against s.8(2) requirements. Update non-compliant contracts. Use a standard DPA template for new engagements. Track contract renewal dates.',
        legalReference: 's.8(2)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 8,
      },
      {
        controlRef: 'M12-C02',
        title: 'Vendor Register',
        description: 'Maintain a register of all data processors and sub-processors, including their processing activities, contract status, security certifications, and last assessment date.',
        guidance: 'Centralise vendor information in a register. Track: vendor name, processing scope, contract dates, certifications (SOC2/ISO27001), and last due diligence date. Review quarterly.',
        legalReference: 's.8(2)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
      {
        controlRef: 'M12-C03',
        title: 'Sub-Processor Controls',
        description: 'Implement controls to manage sub-processors engaged by primary data processors. Ensure sub-processors are bound by equivalent data protection obligations.',
        guidance: 'Require prior approval for sub-processor engagement. Flow down contractual obligations. Maintain a sub-processor register. Conduct periodic assessments.',
        legalReference: 's.8(2)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
      {
        controlRef: 'M12-C04',
        title: 'Cross-Border Transfer Checks s.16/Rule 15',
        description: 'Before transferring personal data outside India, verify that the destination country is not on the restricted list and that appropriate safeguards are in place per Rule 15.',
        guidance: 'Check the government\'s restricted country list before each new transfer. Document legal basis for transfers. Implement contractual safeguards. Monitor for list updates.',
        legalReference: 's.16, Rule 15',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 8,
      },
      {
        controlRef: 'M12-C05',
        title: 's.17(1)(d) Exemption Documentation',
        description: 'If relying on the s.17(1)(d) exemption for cross-border transfers related to contractual obligations, document the exemption ground and maintain records.',
        guidance: 'Identify transfers relying on this exemption. Document the contractual relationship and necessity. Review periodically to ensure the exemption still applies.',
        legalReference: 's.17(1)(d)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 5,
      },
    ],
  },

  /* ── Module 13: Board Engagement ── */
  {
    title: 'Board Engagement',
    description: 'Preparedness for Data Protection Board interactions including notifications, penalty risk, and undertaking/mediation processes.',
    displayOrder: 13,
    isSdfOnly: false,
    controls: [
      {
        controlRef: 'M13-C01',
        title: 'Board Notification Readiness',
        description: 'Maintain readiness to engage with the Data Protection Board of India, including designated contact points, response procedures, and supporting documentation templates.',
        guidance: 'Designate a Board liaison. Prepare response templates for inquiries. Maintain a compliance evidence repository. Conduct annual readiness reviews.',
        legalReference: 's.18-27',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
      {
        controlRef: 'M13-C02',
        title: 'Penalty Risk Register',
        description: 'Maintain a register of potential penalty exposure, mapping non-compliance areas to the penalty provisions in the First Schedule of the Act.',
        guidance: 'Map each obligation to its penalty provision. Assess current compliance level and residual risk. Calculate potential exposure. Present to the board with remediation plans.',
        legalReference: 'First Schedule, s.33-34',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 6,
      },
      {
        controlRef: 'M13-C03',
        title: 'Undertaking/Mediation Readiness',
        description: 'Prepare for the possibility of voluntary undertakings, mediation, or consent orders from the Board. Have legal counsel and response procedures in place.',
        guidance: 'Brief legal counsel on undertaking and mediation processes. Prepare templates for voluntary undertakings. Define internal decision-making authority for settlements.',
        legalReference: 's.27, s.29',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 5,
      },
    ],
  },

  /* ── Module 14: Privacy Programme ── */
  {
    title: 'Privacy Programme',
    description: 'Organisational privacy programme governance including charter, RACI, policies, training, and maturity assessment.',
    displayOrder: 14,
    isSdfOnly: false,
    controls: [
      {
        controlRef: 'M14-C01',
        title: 'Programme Charter',
        description: 'Establish a formal privacy programme charter defining scope, objectives, governance structure, and executive sponsorship for data protection compliance.',
        guidance: 'Draft a charter with executive sponsor sign-off. Define programme scope, budget, milestones, and success metrics. Review annually.',
        legalReference: 'Best Practice',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
      {
        controlRef: 'M14-C02',
        title: 'RACI Matrix',
        description: 'Define a RACI (Responsible, Accountable, Consulted, Informed) matrix for all data protection obligations, mapping roles across the organisation.',
        guidance: 'Create a RACI per major obligation cluster. Assign roles at the individual or position level. Validate with department heads. Update when organisational structure changes.',
        legalReference: 'Best Practice',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 6,
      },
      {
        controlRef: 'M14-C03',
        title: 'Policy Suite',
        description: 'Maintain a comprehensive suite of data protection policies covering privacy, data handling, retention, breach response, vendor management, and data principal rights.',
        guidance: 'Draft or update policies per compliance area. Ensure policies are approved, published internally, and accessible to all staff. Review annually and upon regulatory changes.',
        legalReference: 'Best Practice',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
      {
        controlRef: 'M14-C04',
        title: 'Training Programme',
        description: 'Implement a data protection training programme covering all staff with role-specific modules for high-risk processing roles. Track completion and test comprehension.',
        guidance: 'Deploy annual mandatory training for all staff. Add role-specific modules for DPO, IT, HR, marketing. Track completion rates. Test comprehension with assessments.',
        legalReference: 'Best Practice',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
      {
        controlRef: 'M14-C05',
        title: 'Maturity Assessment',
        description: 'Conduct periodic assessments of the data protection programme\'s maturity level against a recognised maturity model. Track progress and set improvement targets.',
        guidance: 'Choose a maturity model (e.g., NIST Privacy Framework, AICPA PMM). Conduct self-assessments quarterly, independent assessments annually. Track scores over time.',
        legalReference: 'Best Practice',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 5,
      },
      {
        controlRef: 'M14-C06',
        title: 'Board Reporting',
        description: 'Prepare and deliver regular reports to the board or senior management on privacy programme status, compliance metrics, incidents, and risk posture.',
        guidance: 'Prepare quarterly dashboards covering: compliance score trends, open risks, incident stats, training completion, rights request volumes, and upcoming regulatory changes.',
        legalReference: 'Best Practice',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 6,
      },
    ],
  },

  /* ── Module 15: AI & Emerging Tech ── */
  {
    title: 'AI & Emerging Tech',
    description: 'AI processing registers, purpose limitation for training data, public data scraping assessment, and sector-specific compliance.',
    displayOrder: 15,
    isSdfOnly: false,
    controls: [
      {
        controlRef: 'M15-C01',
        title: 'AI Processing Register',
        description: 'Maintain a register of all AI and machine learning systems that process personal data, including training data sources, processing purposes, and deployment status.',
        guidance: 'Inventory all AI/ML systems processing personal data. Document: model name, purpose, training data sources, personal data categories, deployment status, and responsible team.',
        legalReference: 's.8, Rule 13(3)',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
      {
        controlRef: 'M15-C02',
        title: 'Purpose Limitation for Training Data',
        description: 'Ensure that personal data used for AI/ML model training is collected and processed only for the specified purpose with valid consent. Repurposing requires fresh consent.',
        guidance: 'Audit training datasets for personal data. Verify consent covers AI/ML training purpose. Implement data anonymisation where possible. Document purpose limitation analysis per model.',
        legalReference: 's.5, s.6',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 8,
      },
      {
        controlRef: 'M15-C03',
        title: 'Public Data Scraping Assessment',
        description: 'Assess whether any AI/ML systems use personal data obtained by scraping public sources, and determine compliance implications under the Act.',
        guidance: 'Audit training data pipelines for scraped data. Assess whether scraped data contains personal data and whether it falls within the Act\'s scope. Document findings and remediation.',
        legalReference: 's.3, s.4',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 6,
      },
      {
        controlRef: 'M15-C04',
        title: 'Sector-Specific Compliance — BFSI/Healthcare/E-commerce',
        description: 'Address sector-specific data protection requirements and regulatory expectations for industries such as BFSI, healthcare, and e-commerce that may have additional obligations.',
        guidance: 'Identify applicable sector regulators (RBI, IRDAI, NHA, etc.). Map additional requirements to the privacy programme. Implement sector-specific controls. Monitor for new sector guidelines.',
        legalReference: 'Sectoral regulations',
        isSdfOnly: false,
        responseType: 'simple_status',
        riskWeight: 7,
      },
    ],
  },
];

async function seed() {
  const existing = await Framework.findOne({
    where: { name: FRAMEWORK.name, version: FRAMEWORK.version },
  });

  if (existing) {
    console.log(`Framework "${FRAMEWORK.name}" v${FRAMEWORK.version} already exists (${existing.id}). Skipping.`);
    return;
  }

  const t = await sequelize.transaction();

  try {
    const fw = await Framework.create(FRAMEWORK, { transaction: t });
    console.log(`Created framework: ${fw.id}`);

    for (const sectionDef of SECTIONS) {
      const { controls: controlDefs, ...sectionFields } = sectionDef;

      const section = await FrameworkSection.create(
        { ...sectionFields, frameworkId: fw.id },
        { transaction: t },
      );

      let controlOrder = 0;
      for (const controlDef of controlDefs) {
        controlOrder += 1;
        const { questions: questionDefs, ...controlFields } = controlDef;

        const control = await FrameworkControl.create(
          { ...controlFields, sectionId: section.id, displayOrder: controlOrder },
          { transaction: t },
        );

        if (questionDefs?.length) {
          let qOrder = 0;
          for (const qDef of questionDefs) {
            qOrder += 1;
            await ControlQuestion.create(
              { ...qDef, controlId: control.id, displayOrder: qOrder },
              { transaction: t },
            );
          }
        }
      }
    }

    await t.commit();
    console.log('Seed complete.');
  } catch (err) {
    await t.rollback();
    console.error('Seed failed:', err);
    process.exit(1);
  }
}

export default seed;

const isMain = process.argv[1]?.endsWith('dpdpa-framework-v1.js');
if (isMain) {
  seed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
