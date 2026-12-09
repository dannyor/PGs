cmake_minimum_required(VERSION 3.20)
project(structural_demo_cpp LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

add_library(structural_demo
  src/core.cpp
  src/durable.cpp
  src/nested.cpp
  src/parallel.cpp
  src/simple.cpp
  src/types.cpp
)
target_include_directories(structural_demo PUBLIC include)
target_compile_options(structural_demo PRIVATE -Wall -Wextra -Wpedantic)

enable_testing()

add_executable(structural_spec test/structural_spec.cpp)
target_link_libraries(structural_spec PRIVATE structural_demo)
add_test(NAME structural_spec COMMAND structural_spec)

add_executable(structural_coverage test/structural_coverage.cpp)
target_link_libraries(structural_coverage PRIVATE structural_demo)
add_test(NAME structural_coverage COMMAND structural_coverage)
