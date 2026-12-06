import type { TopicBlueprint } from "./types";

export const CLOUD_DEVOPS_BLUEPRINTS: TopicBlueprint[] = [
  /* ================================================================== */
  /* CLOUD SECURITY & ARCHITECTURE                                      */
  /* ================================================================== */
  {
    match: ["iam", "identity boundary", "federation", "oidc", "least-privilege", "kms", "envelope encryption"],
    courseMatch: ["cloud", "zero trust"],
    objectives: [
      "Author least-privilege IAM policies scoped to explicit actions, resource ARNs, and condition keys.",
      "Replace static long-lived API keys with short-lived OIDC federation and IAM role assumption.",
      "Explain how envelope encryption (DEK + KMS KEK) protects data at rest without bottlenecking throughput.",
      "Evaluate permission boundaries to prevent privilege escalation by delegated builders.",
    ],
    prerequisites: [
      "Basic understanding of cloud accounts, APIs, and symmetric vs. asymmetric cryptography.",
    ],
    foundation: `In modern cloud platforms, **identity is the primary security perimeter**. A misconfigured IAM policy with \`"Action": "*"\` or \`"Resource": "*"\` bypasses network firewalls completely.

**Core IAM Principles:**
1. **Explicit Deny Wins:** If any attached policy (SCP, permission boundary, or resource policy) explicitly denies an action, access is blocked regardless of Allow statements.
2. **Short-Lived Credentials:** Workloads assume roles via STS/OIDC tokens that expire in 15–60 minutes, eliminating static secrets.
3. **Envelope Encryption:** Large objects are encrypted locally with a fast symmetric Data Encryption Key (DEK); only the tiny DEK is encrypted by the KMS Key Encryption Key (KEK).`,
    architecture: `\`\`\`text
CI Runner / Pod (OIDC JWT) ──▶ STS AssumeRoleWithWebIdentity ──▶ Ephemeral Creds (15m TTL)
                                                                      │
                                                                      ▼
App Data ──▶ Encrypt with DEK ──▶ Ciphertext + KMS-Encrypted DEK ──▶ Object Storage
\`\`\``,
    demo: {
      scenario: "Scope an IAM execution policy to allow reading and writing only to a specific prefix and require KMS encryption on uploads.",
      environment: "AWS/Cloud IAM Policy JSON",
      language: "json",
      code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowScopedBucketObjects",
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::zapsters-artifacts-prod/tenants/*"
    },
    {
      "Sid": "DenyUnencryptedUploads",
      "Effect": "Deny",
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::zapsters-artifacts-prod/*",
      "Condition": {
        "StringNotEquals": {
          "s3:x-amz-server-side-encryption": "aws:kms"
        }
      }
    }
  ]
}`,
      expectedOutput: `Policy Evaluation:
  - s3:GetObject on tenants/org-42/report.pdf -> ALLOWED
  - s3:PutObject without x-amz-server-side-encryption=aws:kms -> EXPLICIT DENY
  - s3:DeleteBucket -> IMPLICIT DENY`,
      explanation: `Combining a narrowly scoped \`Allow\` with a conditional \`Deny\` enforces encryption-in-transit/at-rest even if another policy grants broad S3 permissions.`,
    },
    industryApplication: `Production SaaS platforms use IAM Permission Boundaries for developer sandboxes and OIDC federation from GitHub Actions so zero cloud access keys ever exist in CI secrets.`,
    exercises: {
      beginner: "Identify why `\"Action\": \"s3:*\"` violates least privilege even when restricted to a single bucket.",
      intermediate: "Add a `Condition` block requiring `aws:SecureTransport: \"true\"` to reject plaintext HTTP requests.",
      advanced: "Trace how an attacker with `iam:PassRole` + `ec2:RunInstances` could escalate privileges if permissions boundaries are missing.",
      challenge: "Design an OIDC trust policy restricting role assumption exclusively to `repo:org/academy:ref:refs/heads/main`.",
    },
    troubleshooting: [
      "**`AccessDenied` despite `Allow` policy**: Check Service Control Policies (SCPs), KMS key policies (KMS requires explicit key-policy or grant access), and VPC endpoint policies.",
      "**Cross-account access failing**: Both the caller's IAM role AND the target resource policy must allow the action.",
    ],
    bestPractice: {
      title: "Use OIDC Federation & Explicit Encryption Conditions",
      description:
        "Eliminate static IAM user keys in favor of short-lived OIDC/STS role assumption, and enforce KMS encryption via explicit Deny conditions.",
    },
    summary: `Least-privilege IAM, short-lived OIDC federation, and KMS envelope encryption form the core identity and data-protection boundary of defensible cloud architectures.`,
    keyTakeaways: [
      "Explicit Deny overrides every Allow across SCPs, boundaries, and resource policies.",
      "OIDC federation eliminates long-lived static cloud credentials.",
      "KMS requires permissions on both the IAM role and the KMS key policy.",
    ],
  },
  {
    match: ["vpc", "subnet", "ingress", "egress", "multi-az", "failover", "private endpoints", "zero trust", "micro-segmentation", "mtls"],
    objectives: [
      "Design non-overlapping VPC CIDR blocks across public, private application, and isolated database tiers.",
      "Compare stateful Security Groups against stateless Network ACLs and route tables.",
      "Explain how private endpoints and mTLS service meshes eliminate implicit network trust.",
      "Architect multi-AZ failover for compute and relational databases without single points of failure.",
    ],
    prerequisites: [
      "Understanding of IPv4 CIDR notation and TCP/UDP ports.",
    ],
    foundation: `A well-segmented cloud network isolates workloads by trust tier:
- **Public Subnets:** Host only load balancers and NAT gateways with a route to an Internet Gateway.
- **Private App Subnets:** Host application containers/VMs with no public IPs; outbound traffic routes through NAT or private endpoints.
- **Isolated Data Subnets:** Host databases with zero internet route.

In a **Zero Trust** architecture, network location alone never grants access: every service-to-service call is authenticated via **mTLS** (mutual TLS using short-lived X.509 workload identities) and authorized by explicit policy.`,
    architecture: `\`\`\`text
Internet ──▶ [ Public Subnet: ALB (443) ]
                  │  (Security Group: allow 443 -> app:8080)
                  ▼
             [ Private Subnet: App Pods (mTLS) ] ──▶ [ VPC Endpoint (S3/KMS) ]
                  │  (Security Group: allow 5432)
                  ▼
             [ Isolated Subnet: Primary DB ] ══(Sync Replication)══▶ [ Standby DB (AZ-2) ]
\`\`\``,
    demo: {
      scenario: "Calculate subnet CIDR splits for a `/16` VPC and verify mTLS certificate identity between two microservices.",
      environment: "Linux / OpenSSL & CIDR planning",
      language: "bash",
      code: `# 1. Inspect a workload mTLS leaf certificate Subject Alternative Name (SPIFFE ID)
openssl x509 -in /etc/certs/workload.pem -noout -subject -issuer -dates -ext subjectAltName

# 2. Example multi-AZ /16 VPC CIDR allocation table:
# VPC:               10.20.0.0/16  (65,536 IPs)
# Public  AZ-a/b:    10.20.0.0/24, 10.20.1.0/24   (256 IPs each)
# Private AZ-a/b:    10.20.16.0/20, 10.20.32.0/20 (4,096 IPs each for pods/VMs)
# Data    AZ-a/b:    10.20.64.0/24, 10.20.65.0/24 (256 IPs each)`,
      expectedOutput: `subject=O = Zapsters Mesh
issuer=CN = cluster-intermediate-ca
notBefore=Dec  6 08:00:00 2026 GMT
notAfter=Dec  7 08:00:00 2026 GMT
X509v3 Subject Alternative Name:
    URI:spiffe://academy.zapsters.dev/ns/prod/sa/orders-api`,
      explanation: `Notice the 24-hour certificate lifetime and SPIFFE URI SAN: even if an attacker compromises a pod in the same VPC, they cannot impersonate \`orders-api\` without its short-lived private key.`,
    },
    industryApplication: `Financial and healthcare cloud environments pair VPC private endpoints (keeping storage/KMS traffic off the public internet) with Envoy/Istio mTLS service meshes for workload-to-workload authorization.`,
    exercises: {
      beginner: "Calculate the usable host count in a `/24` AWS subnet (remember 5 IPs are reserved per subnet).",
      intermediate: "Trace the stateful vs. stateless rule difference if an app receives a response on ephemeral port `49152`.",
      advanced: "Design a multi-AZ failover plan for a stateful PostgreSQL primary and read replica, including DNS/connection-pool recovery.",
      challenge: "Diagnose why a private-subnet pod times out calling S3 even though its Security Group allows outbound `443` (hint: check route tables & NAT/Gateway Endpoint).",
    },
    troubleshooting: [
      "**Asymmetric routing / NACL drops**: Stateless NACLs require explicit inbound AND outbound ephemeral port (`1024-65535`) rules.",
      "**CIDR exhaustion in Kubernetes**: Size private subnets (`/20` or `/19`) generously when pods consume VPC IPs.",
    ],
    bestPractice: {
      title: "Isolate Data Tiers & Authenticate Service-to-Service Traffic",
      description:
        "Keep databases in isolated subnets with zero internet routes and enforce mTLS workload identity rather than trusting private IP ranges alone.",
    },
    summary: `Combining tiered VPC subnetting, stateful security groups, multi-AZ redundancy, and mTLS workload identity delivers defense-in-depth from network perimeter to service mesh.`,
    keyTakeaways: [
      "Reserve generous private CIDR space (`/20`) for container workloads.",
      "Security Groups are stateful; Network ACLs are stateless.",
      "Zero Trust replaces implicit subnet trust with mTLS workload identities.",
    ],
  },

  /* ================================================================== */
  /* NETWORKING BASICS                                                  */
  /* ================================================================== */
  {
    match: ["osi", "ipv4", "subnets", "arp", "vlan", "tcp handshake", "dns", "tls", "tcpdump", "wireshark", "retransmissions", "mtu"],
    objectives: [
      "Map protocols and failure modes across OSI Layers 2, 3, 4, and 7.",
      "Compute IPv4 subnet masks, network addresses, broadcast addresses, and CIDR ranges.",
      "Trace the TCP 3-way handshake, sequence/ack numbers, and TLS 1.3 key exchange.",
      "Use `tcpdump` and `dig` to diagnose DNS resolution failures, packet drops, and MTU blackholing.",
    ],
    prerequisites: [
      "Basic familiarity with binary/decimal numbers and running commands in a terminal.",
    ],
    foundation: `Every packet on the wire wraps payloads in nested headers: **Ethernet Frame (L2)** → **IP Packet (L3)** → **TCP/UDP Segment (L4)** → **TLS/HTTP Payload (L7)**.

Understanding where a failure occurs saves hours of guesswork:
- **L2 (ARP / VLAN):** Can two hosts on the same subnet resolve MAC addresses?
- **L3 (IP / Routing / MTU):** Can packets route across subnets without exceeding the 1500-byte MTU (or 1420/1450 over VPN/overlay tunnels)?
- **L4 (TCP / UDP):** Does \`SYN → SYN-ACK → ACK\` complete, or is a firewall dropping packets silently (timeout) vs. sending \`RST\` (port closed)?
- **L7 (DNS / TLS / HTTP):** Does \`dig\` return the expected \`A\`/\`AAAA\` record, and does the TLS certificate chain validate?`,
    architecture: `\`\`\`text
Client                                   Server
  | --- SYN (seq=100, MSS=1460) -------> |
  | <-- SYN-ACK (seq=500, ack=101) ----- |
  | --- ACK (seq=101, ack=501) --------> |  [TCP Established]
  | --- TLS 1.3 ClientHello (SNI) -----> |
  | <-- ServerHello + Cert + Finished -- |  [Encrypted L7 Session Ready]
\`\`\``,
    demo: {
      scenario: "Trace DNS resolution and capture a live TCP handshake on port 443 using `dig` and `tcpdump`.",
      environment: "Linux with dnsutils & tcpdump",
      language: "bash",
      code: `# 1. Trace full DNS delegation from root -> TLD -> authoritative NS
dig +trace academy.zapsters.dev A

# 2. Capture TCP SYN/FIN/RST flags on port 443 without resolving hostnames
sudo tcpdump -i any -nn 'tcp port 443 and (tcp[tcpflags] & (tcp-syn|tcp-rst|tcp-fin) != 0)' -c 6`,
      expectedOutput: `14:02:11.102 IP 10.0.1.15.51822 > 203.0.113.50.443: Flags [S], seq 192837465, win 64240, options [mss 1460]
14:02:11.114 IP 203.0.113.50.443 > 10.0.1.15.51822: Flags [S.], seq 881726354, ack 192837466, win 65160, options [mss 1460]
14:02:11.114 IP 10.0.1.15.51822 > 203.0.113.50.443: Flags [.], ack 1, win 502`,
      explanation: `In \`tcpdump\`, \`[S]\` is SYN, \`[S.]\` is SYN-ACK, and \`[.]\` is ACK. The 12ms delta between SYN and SYN-ACK gives the exact network RTT, independent of application latency.`,
    },
    industryApplication: `When microservices experience intermittent hangs over VPNs or Kubernetes CNI overlays, network engineers inspect \`tcpdump\` for \`[S]\` retransmissions or ICMP "Fragmentation Needed" drops caused by Path MTU blackholing.`,
    exercises: {
      beginner: "Compute the network address, broadcast address, and usable host range for `192.168.10.64/26`.",
      intermediate: "Use `curl -v https://example.com` to inspect DNS resolution, TCP connect time, and TLS ALPN negotiation.",
      advanced: "Explain the difference between a `Connection refused` (`RST` packet) and a `Connection timed out` (dropped `SYN`).",
      challenge: "Write a `tcpdump` BPF filter that captures only DNS queries (UDP port 53) and TCP resets (`tcp-rst`) on interface `eth0`.",
    },
    troubleshooting: [
      "**`tcpdump` looks slow or hangs**: Always pass `-nn` so `tcpdump` does not attempt reverse-DNS lookups on every captured IP.",
      "**MTU blackhole**: Small pings succeed, TLS handshake starts, then large responses stall—test with `ping -M do -s 1472 <host>`.",
    ],
    bestPractice: {
      title: "Isolate Failures Layer by Layer (L3 -> L4 -> L7)",
      description:
        "Verify IP routing and MTU first, TCP handshake (`[S]`/`[S.]`) second, and DNS/TLS/HTTP third so you never debug an application when the network is dropping packets.",
    },
    summary: `Understanding packet encapsulation, CIDR math, TCP handshakes, DNS resolution, and ` + "`tcpdump`" + ` diagnostics equips you to troubleshoot any network or security issue from the wire up.`,
    keyTakeaways: [
      "Always pass `-nn` to `tcpdump` during live packet capture.",
      "TCP `RST` means port closed; silent timeout means packet drop or firewall.",
      "Overlay tunnels reduce effective MTU below 1500 bytes.",
    ],
  },

  /* ================================================================== */
  /* DOCKER, KUBERNETES, TERRAFORM & CI/CD                              */
  /* ================================================================== */
  {
    match: ["multi-stage", "rootless", "distroless", "sbom", "container", "deployments", "readiness", "crashloopbackoff", "networkpolicies", "hpa", "ingress"],
    objectives: [
      "Build minimal, non-root, multi-stage container images with deterministic layer caching and SBOMs.",
      "Configure Kubernetes Deployments, Readiness/Liveness probes, ResourceQuotas, and PodDisruptionBudgets.",
      "Isolate cluster namespaces with default-deny NetworkPolicies and terminate TLS at Ingress.",
      "Diagnose `CrashLoopBackOff`, `ImagePullBackOff`, OOMKills, and CoreDNS failures systematically.",
    ],
    prerequisites: [
      "Familiarity with Linux processes, ports, and YAML syntax.",
    ],
    foundation: `Containers are not lightweight VMs—they are **isolated Linux processes** using kernel **namespaces** (PID, net, mnt) and **cgroups** (CPU/memory limits).

In Kubernetes, a **Pod** is the smallest deployable unit, managed by a **Deployment** (ReplicaSet controller) and exposed via a **Service** (ClusterIP virtual IP backed by kube-proxy/eBPF).
- **Readiness Probe:** Tells the Service when a pod can accept traffic.
- **Liveness Probe:** Tells the kubelet when to restart a deadlocked container.
- **OOMKilled (Exit Code 137):** The container exceeded its ` + "`resources.limits.memory`" + ` cgroup limit.`,
    architecture: `\`\`\`text
Ingress (TLS) ──▶ Service (ClusterIP) ──▶ [ Pod (Readiness=OK) ] ◀── NetworkPolicy (Allow Ingress only)
                                            │
                                      kubectl describe / logs --previous
\`\`\``,
    demo: {
      scenario: "Debug a pod stuck in `CrashLoopBackOff` and inspect its previous container logs and exit code.",
      environment: "Kubernetes CLI (kubectl)",
      language: "bash",
      code: `# 1. Check pod status and restart counts
kubectl get pods -n production

# 2. Inspect events, probe failures, and last exit code (e.g. 137 OOMKilled or 1 App Error)
kubectl describe pod api-server-7d9f8c6b4-x9k2p -n production

# 3. Read logs from the crashed container instance (before restart)
kubectl logs api-server-7d9f8c6b4-x9k2p -n production --previous --tail=50`,
      expectedOutput: `Last State:     Terminated
  Reason:       OOMKilled
  Exit Code:    137
Events:
  Warning  BackOff  42s (x5 over 3m)  kubelet  Back-off restarting failed container`,
      explanation: `\`kubectl logs --previous\` is essential for \`CrashLoopBackOff\` because the current container may still be starting or already exited. Exit code \`137\` (128 + SIGKILL 9) indicates a cgroup OOM kill.`,
    },
    industryApplication: `Platform engineering teams enforce Pod Security Standards (non-root, read-only root filesystem), automated Trivy/Grype image scanning in CI, and PodDisruptionBudgets before allowing workloads onto production clusters.`,
    exercises: {
      beginner: "Explain the difference between `COPY package.json .` before `COPY . .` in a Dockerfile for layer caching.",
      intermediate: "Write a Kubernetes `readinessProbe` over HTTP `/healthz` with `initialDelaySeconds: 5` and `periodSeconds: 10`.",
      advanced: "Author a default-deny ingress `NetworkPolicy` for namespace `payments` that allows traffic only from pods labeled `app: api-gateway`.",
      challenge: "Troubleshoot a Service returning `503 Service Unavailable` when all Pods show `Running` (check selector labels, targetPort, and readinessProbe).",
    },
    troubleshooting: [
      "**Liveness probe killing slow startups**: Use `startupProbe` for slow-booting apps so `livenessProbe` doesn't restart them prematurely.",
      "**Service has 0 endpoints**: Run `kubectl get endpoints <svc>`—if empty, your Service `selector` doesn't match Pod `labels` or Pods are failing readiness.",
    ],
    bestPractice: {
      title: "Run Non-Root Containers & Separate Readiness from Liveness",
      description:
        "Use distroless non-root images, set explicit memory requests/limits, and never check external database connectivity inside a liveness probe.",
    },
    summary: `Understanding Linux namespaces/cgroups, multi-stage builds, Kubernetes probes, NetworkPolicies, and ` + "`kubectl describe/logs --previous`" + ` turns cluster outages into fast, deterministic diagnoses.`,
    keyTakeaways: [
      "Exit code 137 means `OOMKilled` by the cgroup memory limit.",
      "Always inspect `kubectl logs --previous` for `CrashLoopBackOff`.",
      "Default-deny `NetworkPolicy` prevents lateral movement across namespaces.",
    ],
  },
  {
    match: ["terraform", "remote backends", "state locking", "moved blocks", "policy-as-code", "drift", "canary", "progressive delivery", "slsa", "rollback"],
    objectives: [
      "Configure remote Terraform state backends with locking to prevent concurrent state corruption.",
      "Refactor Terraform modules safely using `moved` blocks without destroying stateful resources.",
      "Enforce policy-as-code (OPA/Rego) and drift detection in automated CI/CD pipelines.",
      "Design canary rollouts gated on error-budget SLOs with automated rollback triggers.",
    ],
    prerequisites: [
      "Basic familiarity with Git pull requests and cloud resource provisioning.",
    ],
    foundation: `**Infrastructure as Code (IaC)** stores desired infrastructure in versioned files and tracks real-world resource mappings in a **state file**. Without **remote state locking**, two engineers running \`terraform apply\` simultaneously can corrupt state or create duplicate resources.

Similarly, **Continuous Delivery** reduces blast radius by decoupling **deployment** (putting code on servers) from **release** (exposing traffic via canary weights or feature flags) and gating promotion on real telemetry.`,
    architecture: `\`\`\`text
PR Opened ──▶ [ terraform fmt/validate/plan ] ──▶ [ OPA Policy Gate ] ──▶ Merge ──▶ [ Locked Apply ]
                                                                                            │
App Release ──▶ [ Build + Sign SLSA ] ──▶ [ Canary 5% Traffic ] ──(Error Rate OK)──▶ [ 100% Rollout ]
                                                   │ (5xx > 1%)
                                                   ▼
                                         [ Automated Rollback ]
\`\`\``,
    demo: {
      scenario: "Safely rename a Terraform resource inside a module using a `moved` block so Terraform updates state in-place without destroying the database.",
      environment: "Terraform 1.8+ HCL",
      language: "hcl",
      code: `# Before: resource "aws_db_instance" "main" { ... }
# After renaming to "primary":
resource "aws_db_instance" "primary" {
  identifier     = "academy-prod-db"
  engine         = "postgres"
  instance_class = "db.t4g.medium"
}

moved {
  from = aws_db_instance.main
  to   = aws_db_instance.primary
}`,
      expectedOutput: `Terraform will perform the following actions:
  # aws_db_instance.main has moved to aws_db_instance.primary
Plan: 0 to add, 0 to change, 0 to destroy.`,
      explanation: `Without the \`moved\` block, Terraform would plan to destroy \`main\` and create \`primary\`. The \`moved\` block migrates the state address atomically with zero downtime.`,
    },
    industryApplication: `Platform teams run \`terraform plan\` in CI with OPA/Conftest checks blocking public S3 buckets or unencrypted RDS instances before human approval, and pair canary deployments with automated Prometheus/Datadog rollback gates.`,
    exercises: {
      beginner: "Explain why storing `terraform.tfstate` in a Git repository is both a concurrency and a security hazard.",
      intermediate: "Write an OPA/Rego rule that denies any Terraform plan creating an `aws_s3_bucket_acl` with `acl == \"public-read\"`.",
      advanced: "Explain how `create_before_destroy = true` prevents downtime during TLS certificate or launch-template replacement.",
      challenge: "Design a CI/CD canary pipeline spec with 5% → 25% → 100% traffic shifts and explicit p99 latency / 5xx rollback thresholds.",
    },
    troubleshooting: [
      "**`Error acquiring the state lock`**: Verify no other CI job is actively running `apply` before inspecting or force-unlocking a stale lock.",
      "**Out-of-band console edits**: Run `terraform plan -refresh-only` to inspect drift before deciding whether to codify or revert manual changes.",
    ],
    bestPractice: {
      title: "Lock Remote State & Gate Applies with Policy-as-Code",
      description:
        "Always use an encrypted, locked remote backend, review `terraform plan` output in CI, and use `moved` blocks for state refactoring.",
    },
    summary: `Remote state locking, \`moved\` refactoring, OPA policy gates, and SLO-driven canary rollbacks make infrastructure and application delivery predictable and reversible.`,
    keyTakeaways: [
      "Remote state locking prevents concurrent `apply` race conditions.",
      "`moved` blocks rename resources in state without destroying them.",
      "Canary rollouts limit blast radius and automate rollback on SLO breaches.",
    ],
  },

  /* ================================================================== */
  /* EMBEDDED SYSTEMS & EDGE IOT TELEMETRY                              */
  /* ================================================================== */
  {
    match: ["mqtt", "x.509", "ota", "telemetry", "edge", "firmware", "watchdog"],
    courseMatch: ["iot", "embedded"],
    objectives: [
      "Compare MQTT QoS 0, QoS 1, and QoS 2 delivery guarantees and power/bandwidth trade-offs.",
      "Provision edge devices with unique X.509 certificates for mutual TLS and topic ACLs.",
      "Design store-and-forward ring buffers and cryptographically signed OTA firmware rollouts.",
    ],
    prerequisites: [
      "Basic understanding of TCP/TLS and publish-subscribe messaging.",
    ],
    foundation: `IoT devices operate over unreliable, power-constrained networks. **MQTT** uses a lightweight binary header (as small as 2 bytes) over persistent TCP/TLS connections:
- **QoS 0 (At most once):** Fire-and-forget—lowest power, suitable for high-frequency non-critical telemetry.
- **QoS 1 (At least once):** Guaranteed delivery via \`PUBACK\`; consumers must handle duplicates idempotently.
- **QoS 2 (Exactly once):** 4-way handshake—highest overhead, reserved for billing or safety commands.

**Security:** Every device must hold a unique X.509 certificate (never a shared fleet password) bound to topic ACLs so device \`dev-104\` can publish only to \`tenants/42/devices/dev-104/telemetry\`.`,
    architecture: `\`\`\`text
Edge Sensor ──(mTLS + X.509)──▶ MQTT Broker (Topic ACLs) ──▶ Ingestion Queue ──▶ Time-Series DB
     │ (Offline?)
     └──▶ Local Flash Ring Buffer (Store & Forward on Reconnect)
\`\`\``,
    demo: {
      scenario: "Verify a device's X.509 client certificate and publish a QoS 1 telemetry payload over mutual TLS.",
      environment: "Mosquitto MQTT CLI / OpenSSL",
      language: "bash",
      code: `# 1. Publish a QoS 1 JSON telemetry message authenticated by device client cert
mosquitto_pub \\
  --cafile ca-chain.pem \\
  --cert device-104.crt \\
  --key device-104.key \\
  -h mqtt.academy.zapsters.dev -p 8883 \\
  -t "devices/device-104/telemetry" \\
  -q 1 \\
  -m '{"seq":4821,"temp_c":24.6,"battery_mv":3890}'`,
      expectedOutput: `Client device-104 sending CONNECT
Client device-104 received CONNACK (0)
Client device-104 sending PUBLISH (d0, q1, r0, m1, 'devices/device-104/telemetry', ... (45 bytes))
Client device-104 received PUBACK (Mid: 1)`,
      explanation: `\`CONNACK (0)\` confirms mTLS authentication succeeded; \`PUBACK (Mid: 1)\` confirms the broker persisted the QoS 1 message.`,
    },
    industryApplication: `Industrial telemetry and smart-energy fleets combine hardware-backed ATECC608/TPM keys, A/B dual-bank flash partitions for atomic OTA rollback, and MQTT Last Will & Testament (LWT) messages for instant offline detection.`,
    exercises: {
      beginner: "Explain why QoS 1 requires idempotent message processing on the cloud ingestion consumer.",
      intermediate: "Design a topic hierarchy and ACL rule preventing one customer's device from subscribing to another customer's telemetry.",
      advanced: "Describe how an A/B bootloader recovers automatically if a newly flashed OTA firmware crashes before clearing the watchdog.",
      challenge: "Calculate flash wear and bandwidth savings when batching 60 one-second readings into a single compressed CBOR payload per minute.",
    },
    troubleshooting: [
      "**Thundering herd on broker restart**: Use randomized exponential backoff with jitter on device reconnects.",
      "**Certificate expiration bricks field devices**: Provision automated rotation before expiry and maintain a secondary recovery CA.",
    ],
    bestPractice: {
      title: "Unique Per-Device X.509 Certs & Atomic A/B OTA Updates",
      description:
        "Never share credentials across devices, enforce per-device topic ACLs, and verify Ed25519/ECDSA firmware signatures before booting new OTA images.",
    },
    summary: `Reliable edge IoT combines lightweight MQTT QoS guarantees, per-device mTLS identity, local store-and-forward buffering, and signed A/B OTA updates.`,
    keyTakeaways: [
      "QoS 1 guarantees delivery at least once; deduplicate by `(device_id, seq)`.",
      "Bind X.509 Common Name / SAN to strict MQTT topic ACLs.",
      "Always sign OTA firmware and support automatic A/B rollback.",
    ],
  },
];
