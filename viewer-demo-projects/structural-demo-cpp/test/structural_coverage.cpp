#include <iostream>
#include <stdexcept>

#include "structural_demo/core.h"

int main() {
  structural_demo::TraceLog trace;
  structural_demo::ClassB gateway(trace);
  structural_demo::ClassC parser(trace);
  try {
    try {
      gateway.accept("   ");
      throw std::runtime_error("empty input was accepted");
    } catch (const std::invalid_argument&) {
      // Expected boundary rejection.
    }
    try {
      parser.parse("invalid");
      throw std::runtime_error("malformed input was accepted");
    } catch (const std::invalid_argument&) {
      // Expected parser rejection.
    }
    std::cout << "coverage boundaries passed\n";
    return 0;
  } catch (const std::exception& error) {
    std::cerr << error.what() << '\n';
    return 1;
  }
}
