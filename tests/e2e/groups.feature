Feature: Grupos
  In order to organize meetups for specific communities
  As a signed-in user
  I want to create, view, update, and delete groups

  Background:
    Given I am signed in as a group owner

  Scenario: Crear un grupo con datos válidos
    When I open the page "/groups/new"
    Then I should see the group creation form
    When I fill the group form with valid data
    And I submit the group form
    Then I should be on the created group detail page
    And I should see the created group name

  Scenario: Ver la lista de mis grupos
    Given I have created a group
    When I open the page "/me/groups"
    Then I should see my groups list
    And I should see the created group in my groups

  Scenario: Actualizar un grupo
    Given I have created a group
    When I open the group detail page
    And I click the edit group button
    Then I should see the group edit form
    When I update the group name and description
    And I submit the group form
    Then I should see the updated group name and description

  Scenario: Eliminar un grupo
    Given I have created a group
    When I open the group detail page
    And I delete the group
    Then I should be redirected to my groups page
    And I should not see the deleted group

  Scenario: Buscar grupos por propietario
    Given I have created a group
    When I search groups by my username
    Then I should find the created group

  Scenario: Buscar grupos por nombre
    Given I have created a group with a unique name
    When I search groups by that name
    Then I should find the created group