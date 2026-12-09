#include "structural_demo/nested.h"

#include <algorithm>
#include <cmath>
#include <set>

namespace structural_demo {

bool ClassI::authorize(const DemoRequest& request) {
  const auto authorized = request.account.size() >= 3 && request.amount >= 0;
  trace_.record("ClassI", "authorize", request.account + ":" + (authorized ? "true" : "false"));
  return authorized;
}

EnrichedRequest ClassJ::enrich(const DemoRequest& request) {
  std::set<std::string> normalized;
  for (auto tag : request.tags) {
    tag.erase(std::remove_if(tag.begin(), tag.end(), [](unsigned char character) { return std::isspace(character); }), tag.end());
    std::transform(tag.begin(), tag.end(), tag.begin(), [](unsigned char character) { return std::tolower(character); });
    normalized.insert(std::move(tag));
  }
  EnrichedRequest result;
  static_cast<DemoRequest&>(result) = request;
  result.normalized_tags.assign(normalized.begin(), normalized.end());
  trace_.record("ClassJ", "enrich", std::to_string(result.normalized_tags.size()));
  return result;
}

int ClassK::calculate(const EnrichedRequest& request) {
  auto value = request.amount;
  for (const auto& tag : request.normalized_tags) {
    if (tag == "priority") value += 12;
    if (tag == "discount") value -= std::min(10, static_cast<int>(std::floor(value * 0.1)));
    if (tag.rfind("weight:", 0) == 0) {
      try { value += std::stoi(tag.substr(7)); } catch (const std::exception&) { /* Invalid weights contribute nothing. */ }
    }
  }
  value = std::max(0, value);
  trace_.record("ClassK", "calculate", std::to_string(value));
  return value;
}

int ClassL::record_audit(const std::string& request_id, int value) {
  entries_.push_back(request_id + ":" + std::to_string(value));
  trace_.record("ClassL", "recordAudit", std::to_string(entries_.size()));
  return static_cast<int>(entries_.size());
}

NestedResult ClassH::execute(const DemoRequest& request) {
  trace_.record("ClassH", "execute", request.id);
  if (!authorization_.authorize(request)) return {false, 0, 0};
  const auto enriched = enrichment_.enrich(request);
  const auto value = pricing_.calculate(enriched);
  const auto audit_revision = audit_.record_audit(request.id, value);
  return {true, value, audit_revision};
}

}  // namespace structural_demo
